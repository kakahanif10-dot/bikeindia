import fs from 'node:fs';
import path from 'node:path';
import { validateExternalHttpsUrl } from './security';

export type CloudStorageProvider = 'vercel_blob' | 'supabase' | 'r2_http' | 'local_app_url';

export interface CloudUploadResult {
  publicUrl: string;
  provider: CloudStorageProvider;
}

export function getConfiguredCloudStorageProvider(): CloudStorageProvider {
  if (hasVercelBlobConfig()) return 'vercel_blob';
  if (hasSupabaseStorageConfig()) return 'supabase';
  if (hasR2HttpConfig()) return 'r2_http';
  return 'local_app_url';
}

function hasVercelBlobConfig(): boolean {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  return Boolean(token && !token.startsWith('YOUR_'));
}

function hasSupabaseStorageConfig(): boolean {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(url && key && !url.startsWith('YOUR_') && !key.startsWith('YOUR_'));
}

function hasR2HttpConfig(): boolean {
  const pub = (process.env.R2_PUBLIC_URL || '').trim();
  const endpoint = (process.env.R2_UPLOAD_ENDPOINT || '').trim();
  return Boolean(pub && endpoint && /^https:\/\//i.test(pub) && /^https:\/\//i.test(endpoint));
}

function getMimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case '.mp4':
      return 'video/mp4';
    case '.mov':
      return 'video/quicktime';
    case '.webm':
      return 'video/webm';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    default:
      return 'image/jpeg';
  }
}

async function uploadToVercelBlob(
  filePath: string,
  objectKey: string,
  contentType: string
): Promise<CloudUploadResult | null> {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (!token) return null;

  const safeKey = objectKey.replace(/^\/+/, '').replace(/[^a-zA-Z0-9/_.-]/g, '_');
  const endpoint = `https://blob.vercel-storage.com/${safeKey}`;
  const check = validateExternalHttpsUrl(endpoint, {
    allowedHosts: ['blob.vercel-storage.com'],
    allowHttp: false,
  });
  if (!check.valid) return null;

  const fileBytes = fs.readFileSync(filePath);
  const res = await fetch(check.url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': contentType,
      'x-add-random-suffix': '0',
    },
    body: fileBytes,
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json().catch(() => ({}))) as { url?: string };
  if (typeof data?.url === 'string') {
    const pubCheck = validateExternalHttpsUrl(data.url, { allowHttp: false });
    if (pubCheck.valid) {
      return { publicUrl: pubCheck.url, provider: 'vercel_blob' };
    }
  }
  return null;
}

async function uploadToSupabaseStorage(
  filePath: string,
  objectKey: string,
  contentType: string
): Promise<CloudUploadResult | null> {
  const baseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'videos').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!baseUrl || !serviceKey || !bucket) return null;

  const safeKey = objectKey.replace(/^\/+/, '').replace(/[^a-zA-Z0-9/_.-]/g, '_');
  const uploadUrl = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${safeKey}`;
  const check = validateExternalHttpsUrl(uploadUrl, { allowHttp: false });
  if (!check.valid) return null;

  const fileBytes = fs.readFileSync(filePath);
  const res = await fetch(check.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      'Content-Type': contentType,
      'x-upsert': 'true',
    },
    body: fileBytes,
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    return null;
  }

  const publicUrl = `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${safeKey}`;
  const pubCheck = validateExternalHttpsUrl(publicUrl, { allowHttp: false });
  if (!pubCheck.valid) return null;

  return { publicUrl: pubCheck.url, provider: 'supabase' };
}

async function uploadToR2Http(
  filePath: string,
  objectKey: string,
  contentType: string
): Promise<CloudUploadResult | null> {
  const endpointBase = (process.env.R2_UPLOAD_ENDPOINT || '').trim().replace(/\/$/, '');
  const publicBase = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/$/, '');
  const uploadToken = (process.env.R2_UPLOAD_TOKEN || '').trim();
  if (!endpointBase || !publicBase) return null;

  const safeKey = objectKey.replace(/^\/+/, '').replace(/[^a-zA-Z0-9/_.-]/g, '_');
  const uploadUrl = `${endpointBase}/${safeKey}`;
  const check = validateExternalHttpsUrl(uploadUrl, { allowHttp: false });
  if (!check.valid) return null;

  const headers: Record<string, string> = { 'Content-Type': contentType };
  if (uploadToken) {
    headers.Authorization = `Bearer ${uploadToken}`;
  }

  const fileBytes = fs.readFileSync(filePath);
  const res = await fetch(check.url, {
    method: 'PUT',
    headers,
    body: fileBytes,
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    return null;
  }

  const publicUrl = `${publicBase}/${safeKey}`;
  const pubCheck = validateExternalHttpsUrl(publicUrl, { allowHttp: false });
  if (!pubCheck.valid) return null;

  return { publicUrl: pubCheck.url, provider: 'r2_http' };
}

/**
 * Uploads a validated local media file to configured cloud object storage
 * (Vercel Blob, Supabase Storage, or Cloudflare R2 HTTP endpoint) and returns
 * a publicly accessible https:// URL required by Higgsfield API.
 * Returns null if no external cloud storage credentials are configured.
 */
export async function uploadMediaToCloudStorage(
  filePath: string,
  folder: 'videos' | 'photos'
): Promise<CloudUploadResult | null> {
  if (!fs.existsSync(filePath)) return null;
  const fileName = path.basename(filePath);
  const ext = path.extname(fileName);
  const contentType = getMimeForExt(ext);
  const objectKey = `nextwallstreet/${folder}/${fileName}`;

  try {
    if (hasVercelBlobConfig()) {
      const result = await uploadToVercelBlob(filePath, objectKey, contentType);
      if (result) return result;
    }
    if (hasSupabaseStorageConfig()) {
      const result = await uploadToSupabaseStorage(filePath, objectKey, contentType);
      if (result) return result;
    }
    if (hasR2HttpConfig()) {
      const result = await uploadToR2Http(filePath, objectKey, contentType);
      if (result) return result;
    }
  } catch {
    return null;
  }

  return null;
}
