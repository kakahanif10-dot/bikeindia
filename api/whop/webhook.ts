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

function verifySignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const bodyStr = rawBody.toString('utf8');
  const trimmed = signatureHeader.trim();

  let timestamp = '';
  let candidateSig = trimmed;
  if (trimmed.includes('v1=')) {
    for (const part of trimmed.split(',').map((s) => s.trim())) {
      if (part.startsWith('t=')) timestamp = part.slice(2);
      if (part.startsWith('v1=')) candidateSig = part.slice(3);
    }
  }

  if (timestamp && /^\d+$/.test(timestamp)) {
    const tsMs = timestamp.length >= 13 ? Number(timestamp) : Number(timestamp) * 1000;
    const skewMs = Math.abs(Date.now() - tsMs);
    if (!Number.isFinite(skewMs) || skewMs > 5 * 60 * 1000) {
      return false;
    }
  }

  const payloads = timestamp ? [`${timestamp}.${bodyStr}`, bodyStr] : [bodyStr];
  for (const data of payloads) {
    const expectedHex = crypto.createHmac('sha256', secret).update(data).digest('hex');
    const expectedB64 = crypto.createHmac('sha256', secret).update(data).digest('base64');
    if (timingSafeEq(candidateSig, expectedHex) || timingSafeEq(candidateSig, expectedB64)) {
      return true;
    }
  }
  return false;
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
  if (!webhookSecret) {
    return res.status(503).json({
      error: 'WHOP_WEBHOOK_SECRET is not configured on this Vercel deployment.',
    });
  }

  const rawBody = await readRawBody(req);
  const sigHeader =
    (req.headers?.['whop-signature'] as string | undefined) ||
    (req.headers?.['x-whop-signature'] as string | undefined) ||
    (req.headers?.['webhook-signature'] as string | undefined);

  if (!verifySignature(rawBody, sigHeader, webhookSecret)) {
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }

  let payload: Record<string, any> = {};
  try {
    const rawStr = rawBody.toString('utf8').trim();
    payload = rawStr ? JSON.parse(rawStr) : req.body && typeof req.body === 'object' ? req.body : {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }

  const eventType = String(payload.action || payload.type || payload.event || '').toLowerCase();
  if (!['payment.succeeded', 'membership.went_valid', 'membership_went_valid'].includes(eventType)) {
    return res.status(200).json({ ignored: true, eventType });
  }

  let data: Record<string, any> = payload.data ?? payload;
  const paymentId = String(data?.payment_id || data?.id || payload?.id || '').trim();

  let amount =
    typeof data?.final_amount === 'number'
      ? data.final_amount
      : typeof data?.subtotal === 'number'
      ? data.subtotal
      : typeof data?.amount === 'number'
      ? data.amount
      : undefined;

  let userId = String(
    data?.metadata?.userId ||
      data?.metadata?.user_id ||
      data?.metadata?.uid ||
      data?.custom_fields?.userId ||
      data?.custom_fields?.user_id ||
      ''
  ).trim();

  let buyerEmail =
    String(
      data?.user?.email ||
        data?.email ||
        data?.buyer?.email ||
        data?.customer_email ||
        ''
    )
      .trim()
      .toLowerCase() || null;

  // Optional Whop API v5 enrichment when WHOP_API_KEY is present and fields are missing
  const whopApiKey = (process.env.WHOP_API_KEY || '').trim();
  if (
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
        if (amount === undefined) {
          if (typeof enriched?.final_amount === 'number') amount = enriched.final_amount;
          else if (typeof enriched?.subtotal === 'number') amount = enriched.subtotal;
          else if (typeof enriched?.amount === 'number') amount = enriched.amount;
        }
        if (!userId) {
          userId = String(
            enriched?.metadata?.userId || enriched?.metadata?.user_id || ''
          ).trim();
        }
        if (!buyerEmail) {
          buyerEmail =
            String(
              enriched?.user?.email || enriched?.email || enriched?.buyer?.email || ''
            )
              .trim()
              .toLowerCase() || null;
        }
      }
    } catch {
      // Keep original webhook fields if enrichment fails transiently
    }
  }

  const productText = [
    data?.product?.title,
    data?.product?.name,
    data?.plan?.title,
    data?.plan?.name,
    data?.plan?.internal_notes,
    data?.product?.description,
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

  const matched = matchTier({ productText, amount });
  if (!matched) {
    return res.status(400).json({ error: 'Unable to match Whop event to a credit package.' });
  }

  if (!userId && !buyerEmail) {
    return res.status(400).json({ error: 'Missing metadata.userId and buyer email in webhook.' });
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
