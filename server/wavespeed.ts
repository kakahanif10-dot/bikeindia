import type { AspectRatioOption, VehicleType } from '../src/types';
import { collectWaveSpeedKeys, shouldRotateWaveSpeedKey } from '../src/utils/studio';

export interface WaveSpeedResult {
  ok: boolean;
  provider: 'wavespeed' | 'queue_manual';
  keySlotUsed: number | null;
  jobId: string | null;
  videoUrl: string | null;
  attempts: number;
  reason?: string;
}

const DEFAULT_V2V_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v1.6-std/video-to-video';

const DEFAULT_I2V_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.1/i2v-480p';

/**
 * Calls WaveSpeedAI (Kling V2V / Wan V2V configurable via env) with automatic rotation
 * across WAVESPEED_API_KEY_1..4. If all keys are depleted (402/429/insufficient balance)
 * or unconfigured, returns `provider: 'queue_manual'` cleanly so the customer sees
 * the priority queue state instead of an error.
 */
export async function submitWaveSpeedGeneration(params: {
  sourceMediaType: 'video' | 'image';
  mediaDataOrUrl: string;
  prompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatioOption;
  vehicleType?: VehicleType;
}): Promise<WaveSpeedResult> {
  const keys = collectWaveSpeedKeys(process.env);
  if (keys.length === 0) {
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

  const size = params.aspectRatio === '9:16' ? '720*1280' : '1280*720';

  for (let i = 0; i < keys.length; i += 1) {
    const apiKey = keys[i];
    const slotNumber = i + 1;
    try {
      const payload =
        params.sourceMediaType === 'video'
          ? {
              video: params.mediaDataOrUrl,
              prompt: params.prompt,
              negative_prompt: params.negativePrompt,
              aspect_ratio: params.aspectRatio,
              duration: 5,
            }
          : {
              image: params.mediaDataOrUrl,
              prompt: params.prompt,
              negative_prompt: params.negativePrompt,
              size,
              duration: 5,
            };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      });

      const bodyText = await response.text();
      if (response.ok) {
        let parsed: Record<string, any> = {};
        try {
          parsed = JSON.parse(bodyText);
        } catch {
          parsed = {};
        }
        const data = parsed.data ?? parsed;
        const jobId = typeof data?.id === 'string' ? data.id : null;
        const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
        const videoUrl =
          typeof outputs[0] === 'string'
            ? outputs[0]
            : typeof data?.output === 'string'
            ? data.output
            : null;

        return {
          ok: true,
          provider: 'wavespeed',
          keySlotUsed: slotNumber,
          jobId,
          videoUrl,
          attempts: slotNumber,
        };
      }

      if (shouldRotateWaveSpeedKey(response.status, bodyText)) {
        continue;
      }

      continue;
    } catch {
      continue;
    }
  }

  return {
    ok: false,
    provider: 'queue_manual',
    keySlotUsed: null,
    jobId: null,
    videoUrl: null,
    attempts: keys.length,
    reason: 'All configured WaveSpeed API keys exhausted or unavailable',
  };
}
