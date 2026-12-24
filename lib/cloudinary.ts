export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  durationSec?: number;
  width?: number;
  height?: number;
  bytes?: number;
  format?: string;
}

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
]);
const ALLOWED_VIDEO_EXT_REGEX = /\.(mp4|mov|webm|m4v)$/i;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB

function readRawCloudinaryConfig(): string {
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const fromVite = viteEnv?.NEXT_PUBLIC_CLOUDINARY_CONFIG;
    if (typeof fromVite === 'string' && fromVite.trim()) {
      return fromVite.trim();
    }
  } catch {
    // Ignore outside Vite/browser environments
  }

  try {
    if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_CLOUDINARY_CONFIG) {
      return process.env.NEXT_PUBLIC_CLOUDINARY_CONFIG.trim();
    }
  } catch {
    // Ignore when process is unavailable
  }

  return '';
}

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const raw = readRawCloudinaryConfig();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<CloudinaryConfig>;
    if (!parsed || typeof parsed !== 'object') return null;

    const cloudName = typeof parsed.cloudName === 'string' ? parsed.cloudName.trim() : '';
    const uploadPreset = typeof parsed.uploadPreset === 'string' ? parsed.uploadPreset.trim() : '';

    if (!cloudName || !uploadPreset) return null;
    if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) return null;

    return { cloudName, uploadPreset };
  } catch {
    return null;
  }
}

export function isCloudinaryConfigured(): boolean {
  return getCloudinaryConfig() !== null;
}

function assertValidHttpsUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Cloudinary did not return a valid HTTPS URL.');
  }
  return parsed.toString();
}

/**
 * Direct browser-to-Cloudinary unsigned video upload helper.
 * Posts multipart form data straight to Cloudinary and returns the public HTTPS `secure_url`.
 */
export async function uploadVideoToCloudinary(
  file: File,
  options?: { folder?: string; signal?: AbortSignal }
): Promise<CloudinaryUploadResult> {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error(
      'Cloudinary is not configured. Set NEXT_PUBLIC_CLOUDINARY_CONFIG with cloudName and uploadPreset.'
    );
  }

  const validMime = ALLOWED_VIDEO_MIME_TYPES.has((file.type || '').toLowerCase());
  const validExt = ALLOWED_VIDEO_EXT_REGEX.test(file.name || '');
  if (!validMime && !validExt) {
    throw new Error('Only MP4, MOV, or WebM video files are supported.');
  }

  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video file is too large (max 50MB).');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    config.cloudName
  )}/video/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', config.uploadPreset);
  if (options?.folder) {
    formData.append('folder', options.folder.replace(/[^a-zA-Z0-9/_-]/g, ''));
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
    signal: options?.signal ?? AbortSignal.timeout(120000),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    public_id?: string;
    duration?: number;
    width?: number;
    height?: number;
    bytes?: number;
    format?: string;
    error?: { message?: string };
  };

  if (!res.ok) {
    const message = payload?.error?.message || `Cloudinary upload failed (HTTP ${res.status}).`;
    throw new Error(message);
  }

  if (typeof payload.secure_url !== 'string' || !payload.secure_url.trim()) {
    throw new Error('Cloudinary response did not include a secure_url.');
  }

  const secureUrl = assertValidHttpsUrl(payload.secure_url.trim());

  return {
    secureUrl,
    publicId: typeof payload.public_id === 'string' ? payload.public_id : '',
    durationSec:
      typeof payload.duration === 'number' && Number.isFinite(payload.duration)
        ? payload.duration
        : undefined,
    width: typeof payload.width === 'number' ? payload.width : undefined,
    height: typeof payload.height === 'number' ? payload.height : undefined,
    bytes: typeof payload.bytes === 'number' ? payload.bytes : undefined,
    format: typeof payload.format === 'string' ? payload.format : undefined,
  };
}
