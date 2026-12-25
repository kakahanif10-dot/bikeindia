import crypto from 'node:crypto';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

export const config = {
  api: {
    bodyParser: false,
  },
};

interface WhopTier {
  key: 'rider' | 'basic' | 'creator' | 'pack-60' | 'pack-130' | 'pack-230';
  label: string;
  priceInr: number;
  pricePaise: number;
  credits: number;
  planId: 'enthusiast' | 'basic' | 'pro';
}

const WHOP_TIERS: WhopTier[] = [
  { key: 'creator', label: 'Creator', priceInr: 5899, pricePaise: 589900, credits: 600, planId: 'pro' },
  { key: 'basic', label: 'Basic', priceInr: 2899, pricePaise: 289900, credits: 220, planId: 'basic' },
  { key: 'rider', label: 'Rider', priceInr: 999, pricePaise: 99900, credits: 100, planId: 'enthusiast' },
  { key: 'pack-230', label: '230 Credits Pack', priceInr: 2999, pricePaise: 299900, credits: 230, planId: 'pro' },
  { key: 'pack-130', label: '130 Credits Pack', priceInr: 1699, pricePaise: 169900, credits: 130, planId: 'basic' },
  { key: 'pack-60', label: '60 Credits Pack', priceInr: 849, pricePaise: 84900, credits: 60, planId: 'enthusiast' },
];

let cachedAdminApp: App | null = null;
let cachedAdminDb: Firestore | null = null;

function getAdminDb(): Firestore {
  if (cachedAdminDb) return cachedAdminDb;

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ''
  ).trim();

  if (!projectId) {
    throw new Error('NEXT_PUBLIC_FIREBASE_PROJECT_ID / FIREBASE_PROJECT_ID is not set.');
  }

  if (getApps().length > 0) {
    cachedAdminApp = getApp();
  } else {
    const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    if (rawSa) {
      const parsed = JSON.parse(rawSa);
      if (typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      cachedAdminApp = initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || projectId,
      });
    } else {
      cachedAdminApp = initializeApp({ projectId });
    }
  }

  cachedAdminDb = getFirestore(cachedAdminApp);
  return cachedAdminDb;
}

function timingSafeEq(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getHeader(headers: Record<string, any> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      if (Array.isArray(v)) return typeof v[0] === 'string' ? v[0] : undefined;
      return typeof v === 'string' ? v : undefined;
    }
  }
  return undefined;
}

function getCandidateSecretKeys(secret: string): Buffer[] {
  const trimmed = secret.trim();
  if (!trimmed) return [];

  const keys: Buffer[] = [];
  const seen = new Set<string>();
  const addKey = (buf: Buffer) => {
    if (!buf.length) return;
    const fp = buf.toString('hex');
    if (seen.has(fp)) return;
    seen.add(fp);
    keys.push(buf);
  };

  // Raw UTF-8 secret (including any ws_ / whsec_ prefix)
  addKey(Buffer.from(trimmed, 'utf8'));

  // Standard Webhooks / Whop prefixed secrets: strip ws_ or whsec_
  const stripped = trimmed.replace(/^(ws_|whsec_)/i, '');
  if (stripped && stripped !== trimmed) {
    addKey(Buffer.from(stripped, 'utf8'));
    if (/^[A-Za-z0-9+/=_-]+$/.test(stripped) && stripped.length >= 8) {
      const normalized = stripped.replace(/-/g, '+').replace(/_/g, '/');
      addKey(Buffer.from(normalized, 'base64'));
    }
  }

  // Raw base64-encoded secret without prefix
  if (/^[A-Za-z0-9+/=_-]+$/.test(trimmed) && trimmed.length >= 16) {
    const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    addKey(Buffer.from(normalized, 'base64'));
  }

  return keys;
}

function isTimestampFresh(timestamp: string, maxSkewMs = 5 * 60 * 1000): boolean {
  if (!/^\d+$/.test(timestamp)) return false;
  const tsMs = timestamp.length >= 13 ? Number(timestamp) : Number(timestamp) * 1000;
  const skewMs = Math.abs(Date.now() - tsMs);
  return Number.isFinite(skewMs) && skewMs <= maxSkewMs;
}

function extractSignatureCandidates(headerVal: string): {
  timestamp: string;
  signatures: string[];
} {
  const trimmed = headerVal.trim();
  let timestamp = '';
  const signatures: string[] = [];

  // Format 1: Standard Webhooks space-separated "v1,<base64sig> v1,<base64sig2>"
  for (const token of trimmed.split(/\s+/)) {
    const t = token.trim();
    if (!t) continue;
    if (t.startsWith('v1,')) {
      const sig = t.slice(3).trim();
      if (sig) signatures.push(sig);
    }
  }

  // Format 2: Legacy comma-separated "t=123456,v1=<hex_or_b64>"
  if (trimmed.includes('v1=') || trimmed.includes('t=')) {
    for (const part of trimmed.split(',').map((s) => s.trim())) {
      if (part.startsWith('t=')) {
        timestamp = part.slice(2).trim();
      } else if (part.startsWith('v1=')) {
        const sig = part.slice(3).trim();
        if (sig) signatures.push(sig);
      }
    }
  }

  // Format 3: Raw hex or base64 digest
  if (signatures.length === 0 && trimmed) {
    signatures.push(trimmed);
  }

  return { timestamp, signatures };
}

function verifySignature(
  rawBody: Buffer,
  headers: Record<string, any> | undefined,
  secret: string
): boolean {
  if (!secret || !headers) return false;
  const secretKeys = getCandidateSecretKeys(secret);
  if (secretKeys.length === 0) return false;

  const bodyStr = rawBody.toString('utf8');
  const webhookId = (getHeader(headers, 'webhook-id') || '').trim();
  const webhookTimestamp = (getHeader(headers, 'webhook-timestamp') || '').trim();
  const stdSigHeader = getHeader(headers, 'webhook-signature');
  const legacyHeaders = [
    getHeader(headers, 'x-whop-signature'),
    getHeader(headers, 'whop-signature'),
    stdSigHeader,
  ].filter((h): h is string => Boolean(h && h.trim()));

  if (legacyHeaders.length === 0) return false;

  const checkMatches = (payloads: string[], signatures: string[]): boolean => {
    for (const key of secretKeys) {
      for (const data of payloads) {
        const expectedHex = crypto.createHmac('sha256', key).update(data).digest('hex');
        const expectedB64 = crypto.createHmac('sha256', key).update(data).digest('base64');
        for (const sig of signatures) {
          if (timingSafeEq(sig, expectedB64) || timingSafeEq(sig, expectedHex)) {
            return true;
          }
        }
      }
    }
    return false;
  };

  // 1. Standard Webhooks verification (webhook-id + webhook-timestamp + webhook-signature)
  if (webhookId && webhookTimestamp && stdSigHeader) {
    if (isTimestampFresh(webhookTimestamp)) {
      const { signatures } = extractSignatureCandidates(stdSigHeader);
      const stdPayload = `${webhookId}.${webhookTimestamp}.${bodyStr}`;
      if (signatures.length > 0 && checkMatches([stdPayload], signatures)) {
        return true;
      }
    }
  }

  // 2. Legacy Whop header verification (x-whop-signature / whop-signature / raw)
  for (const headerVal of legacyHeaders) {
    const { timestamp, signatures } = extractSignatureCandidates(headerVal);
    if (signatures.length === 0) continue;
    if (timestamp && !isTimestampFresh(timestamp)) continue;

    const payloads: string[] = [];
    if (timestamp) payloads.push(`${timestamp}.${bodyStr}`);
    if (webhookId && webhookTimestamp && isTimestampFresh(webhookTimestamp)) {
      payloads.push(`${webhookId}.${webhookTimestamp}.${bodyStr}`);
    }
    if (webhookTimestamp && isTimestampFresh(webhookTimestamp)) {
      payloads.push(`${webhookTimestamp}.${bodyStr}`);
    }
    payloads.push(bodyStr);

    if (checkMatches(payloads, signatures)) {
      return true;
    }
  }

  return false;
}

function parseNumericAmount(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/,/g, '');
    if (/^\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function extractAmount(obj: Record<string, any> | null | undefined): number | undefined {
  if (!obj) return undefined;
  for (const key of ['final_amount', 'amount', 'subtotal', 'total', 'amount_after_fees', 'usd_total']) {
    const parsed = parseNumericAmount(obj[key]);
    if (parsed !== undefined) {
      return parsed;
    }
  }
  return undefined;
}

function extractUserId(
  obj: Record<string, any> | null | undefined,
  fallback?: Record<string, any> | null
): string {
  const fromObj = String(
    obj?.metadata?.userId ||
      obj?.metadata?.user_id ||
      obj?.metadata?.uid ||
      obj?.custom_fields?.userId ||
      obj?.custom_fields?.user_id ||
      ''
  ).trim();
  if (fromObj) return fromObj;
  if (!fallback) return '';
  return String(
    fallback?.metadata?.userId ||
      fallback?.metadata?.user_id ||
      fallback?.metadata?.uid ||
      ''
  ).trim();
}

function extractBuyerEmail(obj: Record<string, any> | null | undefined): string | null {
  if (!obj) return null;
  const raw = String(
    obj?.user?.email ||
      obj?.member?.email ||
      obj?.email ||
      obj?.billing_details?.email ||
      obj?.customer?.email ||
      obj?.buyer?.email ||
      obj?.customer_email ||
      obj?.user_email ||
      obj?.payment_method?.billing_details?.email ||
      obj?.receipt_email ||
      ''
  )
    .trim()
    .toLowerCase();
  return raw || null;
}

function isSettledPayment(obj: Record<string, any> | null | undefined): boolean {
  if (!obj) return false;
  const status = String(obj.status || '').toLowerCase();
  const substatus = String(obj.substatus || '').toLowerCase();
  return (
    status === 'paid' ||
    status === 'succeeded' ||
    status === 'completed' ||
    substatus === 'succeeded' ||
    obj.paid === true
  );
}

function isValidMembership(obj: Record<string, any> | null | undefined): boolean {
  if (!obj) return false;
  const status = String(obj.status || '').toLowerCase();
  return obj.valid === true || status === 'active' || status === 'completed';
}

async function fetchWhopResource(
  paymentId: string,
  eventType: string,
  whopApiKey: string
): Promise<{ ok: boolean; data?: Record<string, any>; kind?: 'payment' | 'membership' }> {
  if (!whopApiKey || !paymentId || !/^[a-zA-Z0-9_-]{4,120}$/.test(paymentId)) {
    return { ok: false };
  }

  const isMembershipId = paymentId.startsWith('mem_') || (eventType.includes('membership') && !paymentId.startsWith('pay_'));
  const endpoints: Array<{ url: string; kind: 'payment' | 'membership' }> = isMembershipId
    ? [
        { url: `https://api.whop.com/api/v5/memberships/${encodeURIComponent(paymentId)}`, kind: 'membership' },
        { url: `https://api.whop.com/api/v1/memberships/${encodeURIComponent(paymentId)}`, kind: 'membership' },
        { url: `https://api.whop.com/api/v5/payments/${encodeURIComponent(paymentId)}`, kind: 'payment' },
        { url: `https://api.whop.com/api/v1/payments/${encodeURIComponent(paymentId)}`, kind: 'payment' },
      ]
    : [
        { url: `https://api.whop.com/api/v5/payments/${encodeURIComponent(paymentId)}`, kind: 'payment' },
        { url: `https://api.whop.com/api/v1/payments/${encodeURIComponent(paymentId)}`, kind: 'payment' },
      ];

  for (const ep of endpoints) {
    try {
      const apiRes = await fetch(ep.url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${whopApiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!apiRes.ok) continue;
      const json = (await apiRes.json().catch(() => ({}))) as Record<string, any>;
      const valid = ep.kind === 'membership' ? isValidMembership(json) : isSettledPayment(json);
      if (valid) {
        return { ok: true, data: json, kind: ep.kind };
      }
      console.warn('[whop-webhook] Whop API returned non-settled status', {
        paymentId,
        kind: ep.kind,
        status: json?.status,
        substatus: json?.substatus,
        valid: json?.valid,
      });
      return { ok: false };
    } catch (err) {
      console.warn('[whop-webhook] Whop API verification request failed', {
        paymentId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { ok: false };
}

function matchTier(params: {
  productText: string;
  amount?: number;
}): WhopTier | null {
  const hay = params.productText.trim().toLowerCase();

  // 1. Match product/plan name FIRST so promo & discount codes still award full credits
  if (hay) {
    if (hay.includes('creator') || /\b600\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'creator')!;
    if (hay.includes('basic') || /\b220\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'basic')!;
    if (hay.includes('rider') || /\b100\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'rider')!;
    if (/\b230\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'pack-230')!;
    if (/\b130\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'pack-130')!;
    if (/\b60\b/.test(hay)) return WHOP_TIERS.find((t) => t.key === 'pack-60')!;
  }

  // 2. Fallback: exact INR paise or whole Rupee amount match (±₹15 tolerance)
  const raw =
    typeof params.amount === 'number' && Number.isFinite(params.amount)
      ? Math.round(params.amount)
      : undefined;

  if (raw !== undefined && raw > 0) {
    const exactPaise = WHOP_TIERS.find((t) => t.pricePaise === raw);
    if (exactPaise) return exactPaise;

    const exactRupee = WHOP_TIERS.find((t) => t.priceInr === raw);
    if (exactRupee) return exactRupee;

    const nearPaise = WHOP_TIERS.find((t) => Math.abs(t.pricePaise - raw) <= 1500);
    if (nearPaise) return nearPaise;

    const nearRupee = WHOP_TIERS.find((t) => Math.abs(t.priceInr - raw) <= 15);
    if (nearRupee) return nearRupee;
  }

  return null;
}

async function readRawBody(req: any): Promise<Buffer> {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => resolve());
    req.on('error', (err: unknown) => reject(err));
  });
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const webhookSecret = (process.env.WHOP_WEBHOOK_SECRET || '').trim();
  const whopApiKey = (process.env.WHOP_API_KEY || '').trim();
  const rawBody = await readRawBody(req);

  let payload: Record<string, any> = {};
  try {
    const rawStr = rawBody.toString('utf8').trim();
    payload = rawStr ? JSON.parse(rawStr) : req.body && typeof req.body === 'object' ? req.body : {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }

  console.log('Whop Webhook Payload:', JSON.stringify(payload));

  const eventType = String(payload.type || payload.event || payload.action || '').toLowerCase();
  const signatureValid = webhookSecret
    ? verifySignature(rawBody, req.headers || {}, webhookSecret)
    : false;

  if (
    ![
      'payment.succeeded',
      'payment_succeeded',
      'membership.went_valid',
      'membership_went_valid',
    ].includes(eventType)
  ) {
    if (!signatureValid) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }
    return res.status(200).json({ ignored: true, eventType });
  }

  let data: Record<string, any> = payload.data || payload;
  const paymentId = String(data?.payment_id || data?.id || payload?.id || '').trim();

  let verifiedViaApi = false;
  if (!signatureValid) {
    console.warn('[whop-webhook] Signature missing or mismatch; attempting authoritative Whop API verification', {
      eventType,
      paymentId,
      hasWebhookSecret: Boolean(webhookSecret),
      hasWhopApiKey: Boolean(whopApiKey),
    });

    if (!whopApiKey || !paymentId) {
      return res.status(401).json({
        error: 'Invalid webhook signature and unable to verify payment via Whop API.',
      });
    }

    const apiCheck = await fetchWhopResource(paymentId, eventType, whopApiKey);
    if (!apiCheck.ok || !apiCheck.data) {
      return res.status(401).json({
        error: 'Invalid webhook signature and Whop API could not verify settled payment.',
      });
    }

    // Security: strictly replace untrusted payload fields with authoritative Whop API data
    data = apiCheck.data;
    verifiedViaApi = true;
  }

  let amount = extractAmount(data);
  let userId = extractUserId(data, verifiedViaApi ? undefined : payload);
  let buyerEmail = extractBuyerEmail(data);

  // Optional Whop API v5 enrichment when signature was valid and fields are missing
  if (
    signatureValid &&
    !verifiedViaApi &&
    whopApiKey &&
    paymentId &&
    /^[a-zA-Z0-9_-]{4,120}$/.test(paymentId) &&
    (!userId || !buyerEmail || amount === undefined)
  ) {
    try {
      const apiRes = await fetch(
        `https://api.whop.com/api/v5/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${whopApiKey}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (apiRes.ok) {
        const enriched = (await apiRes.json().catch(() => ({}))) as Record<string, any>;
        data = { ...data, ...enriched };
        if (amount === undefined) amount = extractAmount(enriched);
        if (!userId) userId = extractUserId(enriched);
        if (!buyerEmail) buyerEmail = extractBuyerEmail(enriched);
      }
    } catch {
      // Keep original webhook fields if enrichment fails transiently
    }
  }

  const productText = [
    data?.product?.title,
    data?.product?.name,
    data?.plan?.name,
    data?.plan?.title,
    data?.product_name,
    data?.plan_name,
    data?.plan?.internal_notes,
    data?.product?.description,
    data?.product_id,
    data?.plan_id,
    data?.plan?.id,
    data?.membership?.plan_id,
    data?.checkout_url,
    data?.plan?.url,
    Array.isArray(data?.line_items)
      ? data.line_items.map((li: any) => `${li?.title || ''} ${li?.name || ''}`).join(' ')
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!userId && !buyerEmail) {
    console.warn('[whop-webhook] Skipping event with no user identifier (test/dummy payload?)', {
      eventType,
      paymentId,
    });
    return res.status(200).json({ received: true, skipped: 'no user identifier' });
  }

  let matched = matchTier({ productText, amount });
  if (!matched) {
    console.warn('[whop-webhook] Unmatched product/amount; defaulting to Rider (+100 credits)', {
      paymentId,
      productText,
      amount,
    });
    matched = WHOP_TIERS.find((t) => t.key === 'rider')!;
  }

  const safePaymentId = (paymentId || `whop_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`)
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .slice(0, 128);

  let db: Firestore;
  try {
    db = getAdminDb();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase Admin initialization failed.';
    return res.status(503).json({ error: msg });
  }

  try {
    let targetUserId = userId;
    if (!targetUserId && buyerEmail) {
      const snap = await db
        .collection('users')
        .where('email', '==', buyerEmail)
        .limit(1)
        .get();
      if (!snap.empty) {
        targetUserId = snap.docs[0].id;
      }
    }

    if (!targetUserId) {
      return res.status(404).json({
        error: 'Could not find a matching user in Firestore for this payment email.',
      });
    }

    const paymentRef = db.collection('processed_payments').doc(safePaymentId);
    const userRef = db.collection('users').doc(targetUserId);
    const nowIso = new Date().toISOString();

    const result = await db.runTransaction(async (tx) => {
      const existingPayment = await tx.get(paymentRef);
      const userSnap = await tx.get(userRef);
      const currentCredits =
        userSnap.exists && typeof userSnap.data()?.credits === 'number'
          ? (userSnap.data()!.credits as number)
          : 0;

      if (existingPayment.exists) {
        return { deduplicated: true, credits: currentCredits };
      }

      if (userSnap.exists) {
        tx.set(
          userRef,
          {
            credits: FieldValue.increment(matched.credits),
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } else {
        tx.set(
          userRef,
          {
            uid: targetUserId,
            name: buyerEmail ? buyerEmail.split('@')[0].slice(0, 40) : 'Rider',
            email: buyerEmail || '',
            avatarId: '8-ball',
            credits: FieldValue.increment(matched.credits),
            videoHistory: [],
            createdAt: nowIso,
            updatedAt: nowIso,
            lastLoginAt: nowIso,
          },
          { merge: true }
        );
      }

      tx.set(paymentRef, {
        paymentId: safePaymentId,
        userId: targetUserId,
        email: buyerEmail || String(userSnap.data()?.email || ''),
        productKey: matched.key,
        productLabel: matched.label,
        creditsAdded: matched.credits,
        amount: amount ?? null,
        eventType,
        processedAt: nowIso,
      });

      return { deduplicated: false, credits: currentCredits + matched.credits };
    });

    return res.status(200).json({
      success: true,
      received: true,
      paymentId: safePaymentId,
      product: matched.key,
      creditsAdded: result.deduplicated ? 0 : matched.credits,
      deduplicated: result.deduplicated,
      userId: targetUserId,
      credits: result.credits,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firestore transaction failed.';
    return res.status(503).json({ error: `Webhook processing failed: ${msg}` });
  }
}
