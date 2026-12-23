import crypto from 'node:crypto';
import path from 'node:path';

// Session signing secret reads from process.env with an in-memory random fallback.
const FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_SECRET;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeEqualsString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function issueAdminToken(ttlSeconds = 60 * 60 * 12): string {
  const payload = {
    role: 'admin',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;
  try {
    const expected = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return false;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload?.role !== 'admin') return false;
    if (typeof payload?.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies a Whop webhook HMAC-SHA256 signature against the raw request payload.
 * Accepts either raw hex digest or `t=<timestamp>,v1=<hex>` format.
 * When a timestamp is included, rejects stale replays older than 5 minutes.
 */
export function verifyWhopWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  const trimmedHeader = signatureHeader.trim();

  // Check `t=...,v1=...` structured format
  let timestamp = '';
  let candidateSig = trimmedHeader;
  if (trimmedHeader.includes('v1=')) {
    const items = trimmedHeader.split(',').map((s) => s.trim());
    for (const item of items) {
      if (item.startsWith('t=')) timestamp = item.slice(2);
      if (item.startsWith('v1=')) candidateSig = item.slice(3);
    }
  }

  // Anti-replay timestamp tolerance window (5 minutes)
  if (timestamp && /^\d+$/.test(timestamp)) {
    const tsMs = timestamp.length >= 13 ? Number(timestamp) : Number(timestamp) * 1000;
    const skewMs = Math.abs(Date.now() - tsMs);
    if (!Number.isFinite(skewMs) || skewMs > 5 * 60 * 1000) {
      return false;
    }
  }

  const payloadsToCheck = timestamp ? [`${timestamp}.${bodyStr}`, bodyStr] : [bodyStr];
  for (const data of payloadsToCheck) {
    const expectedHex = crypto.createHmac('sha256', secret).update(data).digest('hex');
    const expectedB64 = crypto.createHmac('sha256', secret).update(data).digest('base64');
    if (
      timingSafeEqualsString(candidateSig, expectedHex) ||
      timingSafeEqualsString(candidateSig, expectedB64)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a filename inside baseDir and guarantees path confinement using path.sep.
 */
export function resolveConfinedPath(baseDir: string, fileName: string): string | null {
  if (!fileName || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === 'metadata.google.internal' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }
  // Block IPv6 ULA/link-local
  if (/^(fc|fd|fe80)/i.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Strict SSRF-safe external URL validator for outbound API endpoints & returned media URLs.
 * Rejects loopback, cloud metadata (169.254.169.254), RFC1918 private IPs, and non-HTTPS schemes.
 */
export function validateExternalHttpsUrl(
  raw: string,
  options?: { allowedHosts?: readonly string[]; allowHttp?: boolean }
): { valid: true; url: string } | { valid: false; error: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { valid: false, error: 'URL is empty.' };
  try {
    const parsed = new URL(trimmed);
    const protocolAllowed =
      parsed.protocol === 'https:' || (options?.allowHttp && parsed.protocol === 'http:');
    if (!protocolAllowed) {
      return { valid: false, error: 'Only HTTPS external URLs are permitted.' };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, error: 'Embedded credentials in URLs are not allowed.' };
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return { valid: false, error: 'Private or loopback hostnames are blocked.' };
    }
    if (options?.allowedHosts && options.allowedHosts.length > 0) {
      const hostLower = parsed.hostname.toLowerCase();
      const matched = options.allowedHosts.some(
        (allowed) => hostLower === allowed || hostLower.endsWith(`.${allowed}`)
      );
      if (!matched) {
        return { valid: false, error: 'External hostname is not in the allowlist.' };
      }
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter with bounded memory cleanup.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  let lastSweep = Date.now();

  return (key: string): RateLimitDecision => {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (now - lastSweep > Math.max(windowMs, 60_000) || buckets.size > 5000) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length === 0) {
          buckets.delete(bucketKey);
        } else {
          buckets.set(bucketKey, fresh);
        }
      }
      lastSweep = now;
    }

    const existing = buckets.get(key);
    const active = existing ? existing.filter((t) => t > cutoff) : [];
    if (active.length >= maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      buckets.set(key, active);
      return { allowed: false, retryAfterSec };
    }

    active.push(now);
    buckets.set(key, active);
    return { allowed: true, retryAfterSec: 0 };
  };
}

/**
 * Strips internal operational fields (API key slot, raw provider job ID, proprietary prompts,
 * and raw sessionId) before sending an order record over public unauthenticated routes.
 */
export function sanitizePublicOrder<T extends Record<string, any>>(order: T): Record<string, any> {
  const {
    sessionId: _sessionId,
    keySlotUsed: _keySlotUsed,
    providerJobId: _providerJobId,
    promptUsed: _promptUsed,
    negativePromptUsed: _negativePromptUsed,
    ...publicFields
  } = order;
  return publicFields;
}
