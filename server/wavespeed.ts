import type { AspectRatioOption, VehicleType } from '../src/types';
import {
  collectWaveSpeedKeys,
  shouldRotateWaveSpeedKey,
} from '../src/utils/studio';
import { validateExternalHttpsUrl } from './security';

export interface WaveSpeedResult {
  ok: boolean;
  provider: 'wavespeed' | 'queue_manual';
  keySlotUsed: number | null;
  jobId: string | null;
  videoUrl: string | null;
  attempts: number;
  reason?: string;
}

export interface WaveSpeedPollResult {
  status: 'rendering' | 'completed' | 'failed';
  videoUrl: string | null;
  error?: string;
}

const DEFAULT_V2V_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v1.6-std/video-to-video';

const DEFAULT_I2V_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.1/i2v-480p';

const ALLOWED_PROVIDER_HOSTS = ['api.wavespeed.ai'] as const;

// In-memory key health circuit breaker so exhausted/rate-limited keys are skipped automatically
const keyCooldownUntil = new Map<string, number>();

// Per-job poll throttle cache (avoids hammering WaveSpeed when multiple tabs poll /api/orders/:id)
const pollCache = new Map<string, { at: number; result: WaveSpeedPollResult }>();
const POLL_CACHE_TTL_MS = 3500;

function isKeyCoolingDown(apiKey: string): boolean {
  const until = keyCooldownUntil.get(apiKey);
  if (!until) return false;
  if (Date.now() >= until) {
    keyCooldownUntil.delete(apiKey);
    return false;
  }
  return true;
}

function markKeyCooldown(apiKey: string, status: number, bodyText: string): void {
  const lower = bodyText.toLowerCase();
  if (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    lower.includes('insufficient') ||
    lower.includes('balance') ||
    lower.includes('credit')
  ) {
    // Cool depleted/invalid keys for 10 minutes
    keyCooldownUntil.set(apiKey, Date.now() + 10 * 60 * 1000);
    return;
  }
  if (status === 429 || lower.includes('rate limit') || lower.includes('quota')) {
    // Cool rate-limited keys for 60 seconds
    keyCooldownUntil.set(apiKey, Date.now() + 60 * 1000);
  }
}

function extractValidatedVideoUrl(data: Record<string, any>): string | null {
  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  const raw =
    typeof outputs[0] === 'string'
      ? outputs[0]
      : typeof data?.output === 'string'
      ? data.output
      : null;
  if (!raw) return null;
  const checked = validateExternalHttpsUrl(raw, { allowHttp: false });
  return checked.valid ? checked.url : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableTransientError(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

/**
 * High-Shield WaveSpeedAI dispatcher with:
 * - SSRF-safe endpoint host allowlist (`api.wavespeed.ai` HTTPS only)
 * - 5-key rotation (`WAVESPEED_API_KEY_1..5`) with automatic circuit-breaker cooldowns
 * - Exponential backoff + jitter retry for transient 5xx/429/network timeouts
 * - Source-matched duration (5s or 10s), clamped strength (0.3-1.0), and reference image conditioning
 */
export async function submitWaveSpeedGeneration(params: {
  sourceMediaType: 'video' | 'image';
  mediaDataOrUrl: string;
  prompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatioOption;
  vehicleType?: VehicleType;
  referenceImage?: string;
  strength?: number;
  durationSec?: 5 | 10;
}): Promise<WaveSpeedResult> {
  const allKeys = collectWaveSpeedKeys(process.env);
  if (allKeys.length === 0) {
    return {
      ok: false,
      provider: 'queue_manual',
      keySlotUsed: null,
      jobId: null,
      videoUrl: null,
      attempts: 0,
      reason: 'No WaveSpeed API keys configured',
    };
  }

  const endpoint =
    params.sourceMediaType === 'video'
      ? (
          process.env.WAVESPEED_V2V_ENDPOINT ||
          process.env.WAVESPEED_API_ENDPOINT ||
          DEFAULT_V2V_ENDPOINT
        ).trim()
      : (process.env.WAVESPEED_API_ENDPOINT || DEFAULT_I2V_ENDPOINT).trim();

  const endpointCheck = validateExternalHttpsUrl(endpoint, {
    allowedHosts: ALLOWED_PROVIDER_HOSTS,
    allowHttp: false,
  });
  if (!endpointCheck.valid) {
    return {
      ok: false,
      provider: 'queue_manual',
      keySlotUsed: null,
      jobId: null,
      videoUrl: null,
      attempts: 0,
      reason: `Blocked invalid WaveSpeed endpoint: ${endpointCheck.error}`,
    };
  }

  // Prefer healthy keys first; if every key is cooling down, still make one fresh probe pass
  const healthyEntries = allKeys
    .map((key, idx) => ({ key, slot: idx + 1 }))
    .filter((entry) => !isKeyCoolingDown(entry.key));
  const candidates =
    healthyEntries.length > 0
      ? healthyEntries
      : allKeys.map((key, idx) => ({ key, slot: idx + 1 }));

  const size = params.aspectRatio === '9:16' ? '720*1280' : '1280*720';
  const duration: 5 | 10 = params.durationSec === 10 ? 10 : 5;
  const clampedStrength =
    typeof params.strength === 'number' && Number.isFinite(params.strength)
      ? Math.round(Math.max(0.3, Math.min(1.0, params.strength)) * 100) / 100
      : undefined;

  let attempts = 0;
  let lastReason = 'All configured WaveSpeed API keys exhausted or unavailable';

  for (const { key: apiKey, slot: slotNumber } of candidates) {
    const payload: Record<string, unknown> =
      params.sourceMediaType === 'video'
        ? {
            video: params.mediaDataOrUrl,
            prompt: params.prompt,
            negative_prompt: params.negativePrompt,
            aspect_ratio: params.aspectRatio,
            duration,
            cfg_scale: 0.65,
          }
        : {
            image: params.mediaDataOrUrl,
            prompt: params.prompt,
            negative_prompt: params.negativePrompt,
            size,
            duration,
          };

    if (clampedStrength !== undefined) {
      payload.strength = clampedStrength;
    }

    if (params.referenceImage && params.referenceImage.trim()) {
      payload.reference_image = params.referenceImage.trim();
      if (params.sourceMediaType === 'video') {
        payload.image = params.referenceImage.trim();
      }
    }

    // Up to 2 attempts per healthy key for transient 5xx/network hiccups
    for (let retry = 0; retry < 2; retry += 1) {
      attempts += 1;
      try {
        const response = await fetch(endpointCheck.url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(25000),
        });

        const bodyText = await response.text();
        if (response.ok) {
          let parsed: Record<string, any> = {};
          try {
            parsed = JSON.parse(bodyText);
          } catch {
            lastReason = 'Malformed JSON response from WaveSpeed';
            continue;
          }
          const data = parsed.data ?? parsed;
          const jobId =
            typeof data?.id === 'string' && /^[a-zA-Z0-9_-]{4,120}$/.test(data.id)
              ? data.id
              : null;
          const videoUrl = extractValidatedVideoUrl(data);

          if (!jobId && !videoUrl) {
            lastReason = 'WaveSpeed returned success without job ID or video URL';
            break;
          }

          keyCooldownUntil.delete(apiKey);
          return {
            ok: true,
            provider: 'wavespeed',
            keySlotUsed: slotNumber,
            jobId,
            videoUrl,
            attempts,
          };
        }

        markKeyCooldown(apiKey, response.status, bodyText);

        if (shouldRotateWaveSpeedKey(response.status, bodyText)) {
          lastReason = `Key slot ${slotNumber} rotated (${response.status})`;
          break; // Move directly to next key
        }

        if (isRetryableTransientError(response.status) && retry === 0) {
          const jitter = Math.floor(Math.random() * 250);
          await sleep(600 + jitter);
          continue;
        }

        // Non-retryable payload error (e.g., 400/422) — stop hammering remaining keys
        if (response.status === 400 || response.status === 422) {
          lastReason = `Provider rejected request (${response.status})`;
          return {
            ok: false,
            provider: 'queue_manual',
            keySlotUsed: slotNumber,
            jobId: null,
            videoUrl: null,
            attempts,
            reason: lastReason,
          };
        }

        break;
      } catch {
        if (retry === 0) {
          const jitter = Math.floor(Math.random() * 250);
          await sleep(500 + jitter);
          continue;
        }
        lastReason = `Key slot ${slotNumber} timed out`;
      }
    }
  }

  return {
    ok: false,
    provider: 'queue_manual',
    keySlotUsed: null,
    jobId: null,
    videoUrl: null,
    attempts,
    reason: lastReason,
  };
}

/**
 * Polls WaveSpeedAI prediction result endpoint for an active V2V/I2V job ID.
 * Includes a 3.5s per-job cache throttle to prevent rate-limit storms and keeps
 * host pinned strictly to `https://api.wavespeed.ai/`.
 */
export async function pollWaveSpeedResult(
  jobId: string,
  keySlotUsed?: number | null
): Promise<WaveSpeedPollResult> {
  const safeJobId = jobId.trim();
  if (!safeJobId || !/^[a-zA-Z0-9_-]{4,120}$/.test(safeJobId)) {
    return { status: 'rendering', videoUrl: null };
  }

  const cached = pollCache.get(safeJobId);
  if (cached && Date.now() - cached.at < POLL_CACHE_TTL_MS) {
    return cached.result;
  }

  // Keep cache bounded
  if (pollCache.size > 500) {
    const cutoff = Date.now() - 60_000;
    for (const [k, v] of pollCache.entries()) {
      if (v.at < cutoff) pollCache.delete(k);
    }
  }

  const keys = collectWaveSpeedKeys(process.env);
  if (keys.length === 0) {
    return { status: 'rendering', videoUrl: null };
  }

  const orderedKeys: string[] = [];
  const preferredIdx =
    typeof keySlotUsed === 'number' && keySlotUsed >= 1 && keySlotUsed <= keys.length
      ? keySlotUsed - 1
      : -1;
  if (preferredIdx >= 0) {
    orderedKeys.push(keys[preferredIdx]);
  }
  keys.forEach((k, idx) => {
    if (idx !== preferredIdx) orderedKeys.push(k);
  });

  const pollUrl = `https://api.wavespeed.ai/api/v3/predictions/${encodeURIComponent(
    safeJobId
  )}/result`;

  for (const apiKey of orderedKeys) {
    try {
      const response = await fetch(pollUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(10000),
      });

      const bodyText = await response.text();
      if (!response.ok) {
        if (response.status === 404) {
          return { status: 'rendering', videoUrl: null };
        }
        markKeyCooldown(apiKey, response.status, bodyText);
        if (shouldRotateWaveSpeedKey(response.status, bodyText)) {
          continue;
        }
        return { status: 'rendering', videoUrl: null };
      }

      let parsed: Record<string, any> = {};
      try {
        parsed = JSON.parse(bodyText);
      } catch {
        return { status: 'rendering', videoUrl: null };
      }

      const data = parsed.data ?? parsed;
      const remoteStatus = String(data?.status || '').toLowerCase();

      if (remoteStatus === 'completed' || remoteStatus === 'succeeded' || remoteStatus === 'success') {
        const videoUrl = extractValidatedVideoUrl(data);
        if (videoUrl) {
          const result: WaveSpeedPollResult = { status: 'completed', videoUrl };
          pollCache.set(safeJobId, { at: Date.now(), result });
          return result;
        }
        return { status: 'rendering', videoUrl: null };
      }

      if (remoteStatus === 'failed' || remoteStatus === 'error' || remoteStatus === 'canceled') {
        const rawErr =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error.trim().slice(0, 180)
            : 'Render failed on provider cluster.';
        const result: WaveSpeedPollResult = { status: 'failed', videoUrl: null, error: rawErr };
        pollCache.set(safeJobId, { at: Date.now(), result });
        return result;
      }

      const result: WaveSpeedPollResult = { status: 'rendering', videoUrl: null };
      pollCache.set(safeJobId, { at: Date.now(), result });
      return result;
    } catch {
      continue;
    }
  }

  return { status: 'rendering', videoUrl: null };
}

export function getWaveSpeedEngineSummary(): { configuredKeys: number; healthyKeys: number } {
  const keys = collectWaveSpeedKeys(process.env);
  const healthy = keys.filter((k) => !isKeyCoolingDown(k)).length;
  return { configuredKeys: keys.length, healthyKeys: healthy };
}
