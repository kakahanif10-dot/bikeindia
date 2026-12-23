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
