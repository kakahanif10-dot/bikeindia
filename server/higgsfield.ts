import { validateExternalHttpsUrl } from './security';

export interface HiggsfieldSubmitResult {
  ok: boolean;
  provider: 'higgsfield' | 'queue_manual';
  requestId: string | null;
  videoUrl: string | null;
  enhancedPrompt: string;
  reason?: string;
}

export interface HiggsfieldPollResult {
  status: 'rendering' | 'completed' | 'failed';
  videoUrl: string | null;
  rawStatus?: string;
  error?: string;
}

const HIGGSFIELD_EDIT_ENDPOINT =
  'https://api.higgsfield.ai/kling-video/omni/video-edit';
const HIGGSFIELD_STATUS_BASE = 'https://api.higgsfield.ai/requests';
const ALLOWED_HIGGSFIELD_HOSTS = ['api.higgsfield.ai'] as const;

// 3-second per-request_id throttle cache matching the frontend polling cadence
const statusPollCache = new Map<string, { at: number; result: HiggsfieldPollResult }>();
const POLL_INTERVAL_MS = 3000;

function getHiggsfieldCredentials(): string {
  const creds = (process.env.HF_CREDENTIALS || '').trim();
  if (!creds || creds.startsWith('YOUR_') || !creds.includes(':')) {
    return '';
  }
  return creds;
}

export function isHiggsfieldConfigured(): boolean {
  return getHiggsfieldCredentials().length > 0;
}

function getHiggsfieldHeaders(credentials: string): Record<string, string> {
  return {
    Authorization: `Key ${credentials}`,
    'Content-Type': 'application/json',
  };
}

export function getSubjectLockInstruction(vehicleType: 'motorcycle' | 'car'): string {
  return vehicleType === 'motorcycle'
    ? "Lock the motorcycle/dirtbike, wheelie angle, spinning wheels, and rider's exact body posture and helmet"
    : "Lock the car/vehicle body, wheels, reflections, and driver's exact motion";
}

/**
 * Automatic photorealistic prompt enhancer using the exact Higgsfield studio template
 * with dynamic Bike vs Vehicle subject lock instructions.
 */
export function buildHiggsfieldPhotorealisticPrompt(
  userThemeOrPrompt: string,
  options?: { vehicleType?: 'motorcycle' | 'car'; subjectLockOverride?: string }
): string {
  const cleanedTheme = (userThemeOrPrompt || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);

  const targetTheme =
    cleanedTheme || 'a photorealistic cinematic outdoor environment with natural lighting';

  const subjectLockInstruction =
    (options?.subjectLockOverride || '').trim() ||
    (options?.vehicleType
      ? getSubjectLockInstruction(options.vehicleType)
      : 'Keep the foreground subject, vehicle, clothing, facial identity, and exact body/camera motion');

  return `${subjectLockInstruction} from the source video completely unchanged. Replace ONLY the surrounding road, sky, and background environment with ${targetTheme}. Match global illumination, golden-hour/natural sunlight direction, realistic shadows cast onto the ground, accurate reflections on metallic/glossy surfaces, natural depth of field, 35mm cinematic lens, photorealistic, 8k raw footage, seamless edge blending.`;
}

function extractVideoUrlFromResponse(data: Record<string, any>): string | null {
  const candidates: unknown[] = [
    data?.video?.url,
    data?.result?.video?.url,
    data?.output?.url,
    data?.output,
    Array.isArray(data?.videos) ? data.videos[0]?.url ?? data.videos[0] : undefined,
    Array.isArray(data?.outputs) ? data.outputs[0]?.url ?? data.outputs[0] : undefined,
    Array.isArray(data?.results) ? data.results[0]?.url ?? data.results[0] : undefined,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    const checked = validateExternalHttpsUrl(candidate, { allowHttp: false });
    if (checked.valid) {
      return checked.url;
    }
  }
  return null;
}

function extractRequestIdFromResponse(data: Record<string, any>): string | null {
  const candidates: unknown[] = [
    data?.request_id,
    data?.data?.request_id,
    data?.id,
    data?.data?.id,
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string' && /^[a-zA-Z0-9_-]{4,140}$/.test(raw.trim())) {
      return raw.trim();
    }
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

/**
 * Submits a maximum-quality (`mode: "pro"`) video edit job to the official Higgsfield API:
 *   POST https://api.higgsfield.ai/kling-video/omni/video-edit
 * Requires publicly accessible HTTPS `inputVideoUrl` (and optional `backgroundReferenceImageUrl`).
 */
export async function submitHiggsfieldVideoEdit(params: {
  inputVideoUrl: string;
  backgroundReferenceImageUrl?: string | null;
  themeOrPrompt: string;
  aspectRatio?: '9:16' | '16:9';
  vehicleType?: 'motorcycle' | 'car';
  subjectLockOverride?: string;
}): Promise<HiggsfieldSubmitResult> {
  const enhancedPrompt = buildHiggsfieldPhotorealisticPrompt(params.themeOrPrompt, {
    vehicleType: params.vehicleType,
    subjectLockOverride: params.subjectLockOverride,
  });
  const credentials = getHiggsfieldCredentials();
  if (!credentials) {
    return {
      ok: false,
      provider: 'queue_manual',
      requestId: null,
      videoUrl: null,
      enhancedPrompt,
      reason: 'HF_CREDENTIALS (KEY_ID:KEY_SECRET) is not configured.',
    };
  }

  const endpointCheck = validateExternalHttpsUrl(HIGGSFIELD_EDIT_ENDPOINT, {
    allowedHosts: ALLOWED_HIGGSFIELD_HOSTS,
    allowHttp: false,
  });
  if (!endpointCheck.valid) {
    return {
      ok: false,
      provider: 'queue_manual',
      requestId: null,
      videoUrl: null,
      enhancedPrompt,
      reason: endpointCheck.error,
    };
  }

  const videoCheck = validateExternalHttpsUrl(params.inputVideoUrl, {
    allowHttp: false,
  });
  if (!videoCheck.valid) {
    return {
      ok: false,
      provider: 'queue_manual',
      requestId: null,
      videoUrl: null,
      enhancedPrompt,
      reason: 'inputVideoUrl must be a publicly accessible https:// URL for Higgsfield.',
    };
  }

  const payload: Record<string, unknown> = {
    mode: 'pro',
    video_urls: [videoCheck.url],
    prompt: enhancedPrompt,
  };

  if (params.aspectRatio === '9:16' || params.aspectRatio === '16:9') {
    payload.aspect_ratio = params.aspectRatio;
  }

  if (params.backgroundReferenceImageUrl) {
    const imgCheck = validateExternalHttpsUrl(params.backgroundReferenceImageUrl, {
      allowHttp: false,
    });
    if (imgCheck.valid) {
      payload.image_urls = [imgCheck.url];
    }
  }

  let lastReason = 'Higgsfield API request failed.';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(endpointCheck.url, {
        method: 'POST',
        headers: getHiggsfieldHeaders(credentials),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(25000),
      });

      const bodyText = await response.text();
      if (response.ok) {
        let parsed: Record<string, any> = {};
        try {
          parsed = JSON.parse(bodyText);
        } catch {
          lastReason = 'Malformed JSON response from Higgsfield API.';
          continue;
        }

        const requestId = extractRequestIdFromResponse(parsed);
        const videoUrl = extractVideoUrlFromResponse(parsed?.data ?? parsed);

        if (!requestId && !videoUrl) {
          lastReason = 'Higgsfield API returned success without request_id or output video URL.';
          break;
        }

        return {
          ok: true,
          provider: 'higgsfield',
          requestId,
          videoUrl,
          enhancedPrompt,
        };
      }

      if (isRetryableStatus(response.status) && attempt === 0) {
        await sleep(600 + Math.floor(Math.random() * 250));
        continue;
      }

      lastReason = `Higgsfield API rejected request (${response.status}).`;
      break;
    } catch {
      if (attempt === 0) {
        await sleep(500 + Math.floor(Math.random() * 250));
        continue;
      }
      lastReason = 'Higgsfield API request timed out.';
    }
  }

  return {
    ok: false,
    provider: 'queue_manual',
    requestId: null,
    videoUrl: null,
    enhancedPrompt,
    reason: lastReason,
  };
}

/**
 * Polls GET https://api.higgsfield.ai/requests/{request_id}/status
 * with a 3-second per-request throttle cache until COMPLETED or FAILED.
 */
export async function pollHiggsfieldRequestStatus(
  requestId: string
): Promise<HiggsfieldPollResult> {
  const safeRequestId = (requestId || '').trim();
  if (!safeRequestId || !/^[a-zA-Z0-9_-]{4,140}$/.test(safeRequestId)) {
    return { status: 'rendering', videoUrl: null };
  }

  const cached = statusPollCache.get(safeRequestId);
  if (cached && Date.now() - cached.at < POLL_INTERVAL_MS) {
    return cached.result;
  }

  if (statusPollCache.size > 500) {
    const cutoff = Date.now() - 60_000;
    for (const [k, v] of statusPollCache.entries()) {
      if (v.at < cutoff) statusPollCache.delete(k);
    }
  }

  const credentials = getHiggsfieldCredentials();
  if (!credentials) {
    return { status: 'rendering', videoUrl: null };
  }

  const statusUrl = `${HIGGSFIELD_STATUS_BASE}/${encodeURIComponent(safeRequestId)}/status`;
  const urlCheck = validateExternalHttpsUrl(statusUrl, {
    allowedHosts: ALLOWED_HIGGSFIELD_HOSTS,
    allowHttp: false,
  });
  if (!urlCheck.valid) {
    return { status: 'rendering', videoUrl: null };
  }

  try {
    const response = await fetch(urlCheck.url, {
      method: 'GET',
      headers: getHiggsfieldHeaders(credentials),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      if (response.status === 404) {
        return { status: 'rendering', videoUrl: null, rawStatus: 'PENDING' };
      }
      return { status: 'rendering', videoUrl: null };
    }

    const parsed = (await response.json().catch(() => ({}))) as Record<string, any>;
    const data = parsed.data ?? parsed;
    const rawStatus = String(data?.status || parsed?.status || '').toUpperCase();

    if (rawStatus === 'COMPLETED' || rawStatus === 'SUCCEEDED' || rawStatus === 'SUCCESS') {
      const videoUrl = extractVideoUrlFromResponse(data);
      const result: HiggsfieldPollResult = videoUrl
        ? { status: 'completed', videoUrl, rawStatus }
        : { status: 'rendering', videoUrl: null, rawStatus };
      statusPollCache.set(safeRequestId, { at: Date.now(), result });
      return result;
    }

    if (
      rawStatus === 'FAILED' ||
      rawStatus === 'ERROR' ||
      rawStatus === 'CANCELED' ||
      rawStatus === 'CANCELLED' ||
      rawStatus === 'NSFW'
    ) {
      const rawErr =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error.trim().slice(0, 180)
          : typeof parsed?.error === 'string' && parsed.error.trim()
          ? parsed.error.trim().slice(0, 180)
          : `Higgsfield render ended with status ${rawStatus}.`;
      const result: HiggsfieldPollResult = {
        status: 'failed',
        videoUrl: null,
        rawStatus,
        error: rawErr,
      };
      statusPollCache.set(safeRequestId, { at: Date.now(), result });
      return result;
    }

    const result: HiggsfieldPollResult = {
      status: 'rendering',
      videoUrl: null,
      rawStatus: rawStatus || 'IN_PROGRESS',
    };
    statusPollCache.set(safeRequestId, { at: Date.now(), result });
    return result;
  } catch {
    return { status: 'rendering', videoUrl: null };
  }
}
