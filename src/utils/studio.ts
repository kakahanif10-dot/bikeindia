import type { AspectRatioOption, MotionPreset, PlanId } from '../types';
import {
  MASTER_REALISM_PREFIX,
  MASTER_REALISM_SUFFIX,
  STRICT_NEGATIVE_PROMPT,
} from '../data/presets';

/**
 * Builds the strict live-action ARRI Alexa 65 vehicle-preserving prompt pair
 * (`prompt` + `negative_prompt`) sent to WaveSpeedAI / Kling / Wan.
 */
export function buildVehiclePrompt(
  preset: Pick<MotionPreset, 'scenePrompt' | 'name'>,
  aspectRatio: AspectRatioOption
): string {
  const framingNote =
    aspectRatio === '9:16'
      ? ' Vertical 9:16 mobile reel framing centered cleanly on the real vehicle.'
      : ' Wide 16:9 commercial framing with cinematic horizon breathing room.';

  return `${MASTER_REALISM_PREFIX}${preset.scenePrompt}${MASTER_REALISM_SUFFIX}${framingNote}`;
}

export function getStrictNegativePrompt(): string {
  return STRICT_NEGATIVE_PROMPT;
}

/**
 * Maps a Whop plan ID or price amount to the exact credit allocation and plan slug.
 */
export function resolvePlanFromWhopEvent(
  planId: string | undefined | null,
  amountCents: number | undefined | null,
  envPlans: { enthusiast?: string; pro?: string }
): { plan: PlanId; credits: number } | null {
  const normalizedPlan = (planId || '').trim();
  if (normalizedPlan) {
    if (envPlans.pro && normalizedPlan === envPlans.pro.trim()) {
      return { plan: 'pro', credits: 25 };
    }
    if (envPlans.enthusiast && normalizedPlan === envPlans.enthusiast.trim()) {
      return { plan: 'enthusiast', credits: 5 };
    }
    const lower = normalizedPlan.toLowerCase();
    if (lower.includes('pro') || lower.includes('dealer')) {
      return { plan: 'pro', credits: 25 };
    }
    if (lower.includes('enthusiast')) {
      return { plan: 'enthusiast', credits: 5 };
    }
  }

  if (typeof amountCents === 'number' && Number.isFinite(amountCents)) {
    if (amountCents >= 6000) return { plan: 'pro', credits: 25 };
    if (amountCents >= 1500) return { plan: 'enthusiast', credits: 5 };
  }

  return null;
}

/**
 * Collects non-empty WaveSpeed API keys in strict priority order 1 -> 5.
 */
export function collectWaveSpeedKeys(env: Record<string, string | undefined>): string[] {
  const ordered = [
    env.WAVESPEED_API_KEY_1,
    env.WAVESPEED_API_KEY_2,
    env.WAVESPEED_API_KEY_3,
    env.WAVESPEED_API_KEY_4,
    env.WAVESPEED_API_KEY_5,
  ];
  return ordered
    .map((k) => (k ?? '').trim())
    .filter((k) => k.length > 0 && !k.startsWith('YOUR_'));
}

/**
 * Determines whether a WaveSpeed HTTP failure should automatically rotate to the next key.
 */
export function shouldRotateWaveSpeedKey(status: number, bodyText: string): boolean {
  if (status === 401 || status === 402 || status === 403 || status === 429) {
    return true;
  }
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('insufficient') ||
    lower.includes('balance') ||
    lower.includes('quota') ||
    lower.includes('credit') ||
    lower.includes('rate limit')
  );
}

/**
 * Validates that a user- or admin-supplied video URL uses safe http/https schemes only.
 */
export function validateSafeMediaUrl(raw: string): { valid: true; url: string } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL is required.' };
  }
  if (/^\/api\/media\/(photos|videos)\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { valid: true, url: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Only http:// or https:// video URLs are permitted.' };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Please enter a valid video URL starting with https://.' };
  }
}

/**
 * Formats an ISO timestamp into compact dealership-terminal UTC/local date text.
 */
export function formatOrderTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Returns user-facing label text for an order status.
 */
export function getOrderStatusMeta(status: string): {
  label: string;
  shortLabel: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
} {
  switch (status) {
    case 'completed':
      return { label: 'Completed · Ready for 4K Download', shortLabel: 'Completed', tone: 'emerald' };
    case 'queued_manual':
      return { label: 'Queued · Priority GPU Queue', shortLabel: 'Queued Manual', tone: 'amber' };
    case 'rendering':
      return { label: 'Rendering 4K Frames', shortLabel: 'Rendering', tone: 'sky' };
    case 'failed':
      return { label: 'Needs Review', shortLabel: 'Failed', tone: 'rose' };
    default:
      return { label: 'Locking Vehicle Geometry', shortLabel: 'Processing', tone: 'sky' };
  }
}

/**
 * Sanitizes an uploaded filename extension against an explicit allowlist.
 */
export function sanitizeAllowedExtension(
  originalName: string,
  allowed: readonly string[]
): string | null {
  const match = originalName.trim().toLowerCase().match(/\.[a-z0-9]+$/);
  if (!match) return null;
  const ext = match[0];
  return allowed.includes(ext) ? ext : null;
}

/**
 * Clamps slider percentage strictly between 2% and 98%.
 */
export function clampSliderPercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.max(2, Math.min(98, value));
}

export const ALLOWED_CLIP_EXTENSIONS = ['.mp4', '.mov', '.webm'] as const;
export const ALLOWED_CLIP_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
] as const;
export const MAX_CLIP_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

/**
 * Validates client-selected video clip before uploading to /api/upload.
 */
export function validateClipFile(file: { name: string; size: number; type?: string }):
  | { valid: true }
  | { valid: false; error: string } {
  const ext = sanitizeAllowedExtension(file.name || '', ALLOWED_CLIP_EXTENSIONS);
  const mime = (file.type || '').trim().toLowerCase();
  const mimeAllowed = ALLOWED_CLIP_MIME_TYPES.includes(
    mime as (typeof ALLOWED_CLIP_MIME_TYPES)[number]
  );
  if (!ext && !mimeAllowed) {
    return { valid: false, error: 'Use an .mp4, .mov, or .webm video clip.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected video clip appears empty.' };
  }
  if (file.size > MAX_CLIP_SIZE_BYTES) {
    return { valid: false, error: 'Clip must be under 50MB (4–10s recommended).' };
  }
  return { valid: true };
}

