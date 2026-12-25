import crypto from 'node:crypto';

export const config = {
  api: {
    bodyParser: false,
  },
};

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

let cachedToken: { value: string; expiresAt: number; clientEmail: string } | null = null;

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getAdminToken(): Promise<{ token: string; projectId?: string } | null> {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;

  let sa: { client_email?: string; private_key?: string; project_id?: string };
  try {
    sa = JSON.parse(raw);
  } catch {
    return null;
  }

  const email = (sa.client_email || '').trim();
  const key = (sa.private_key || '').replace(/\\n/g, '\n').trim();
  if (!email || !key) return null;

  const now = Date.now();
  if (cachedToken && cachedToken.clientEmail === email && cachedToken.expiresAt - 60_000 > now) {
    return { token: cachedToken.value, projectId: sa.project_id };
  }

  const iat = Math.floor(now / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(
    JSON.stringify({
      iss: email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat,
      exp: iat + 3600,
    })
  )}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(key);

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(`${unsigned}.${b64url(sig)}`)}`,
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;
    cachedToken = {
      value: json.access_token,
      clientEmail: email,
      expiresAt: now + (json.expires_in ?? 3600) * 1000,
    };
    return { token: json.access_token, projectId: sa.project_id };
  } catch {
    return null;
  }
}

function safeEq(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function getHeader(headers: Record<string, any> | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? String(v[0] || '') : String(v || '');
    }
  }
  return '';
}

function verifyWebhookSignature(
  rawBody: Buffer,
  headers: Record<string, any> | undefined,
  secret: string
): boolean {
  if (!secret || !headers) return false;
  const trimmed = secret.trim();
  const keys: Buffer[] = [Buffer.from(trimmed, 'utf8')];
  const stripped = trimmed.replace(/^(ws_|whsec_)/i, '');
  if (stripped && stripped !== trimmed) {
    keys.push(Buffer.from(stripped, 'utf8'));
    if (/^[A-Za-z0-9+/=_-]+$/.test(stripped) && stripped.length >= 8) {
      keys.push(Buffer.from(stripped.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
    }
  }

  const bodyStr = rawBody.toString('utf8');
  const whId = getHeader(headers, 'webhook-id').trim();
  const whTs = getHeader(headers, 'webhook-timestamp').trim();
  const sigHeaders = [
    getHeader(headers, 'webhook-signature'),
    getHeader(headers, 'x-whop-signature'),
    getHeader(headers, 'whop-signature'),
  ].filter(Boolean);
  if (sigHeaders.length === 0) return false;

  const isFresh = (ts: string) => {
    if (!/^\d+$/.test(ts)) return false;
    const ms = ts.length >= 13 ? Number(ts) : Number(ts) * 1000;
    return Number.isFinite(ms) && Math.abs(Date.now() - ms) <= 5 * 60 * 1000;
  };

  for (const hdr of sigHeaders) {
    let t = '';
    const sigs: string[] = [];
    for (const tok of hdr.trim().split(/\s+/)) {
      if (tok.startsWith('v1,')) sigs.push(tok.slice(3).trim());
    }
    if (hdr.includes('v1=') || hdr.includes('t=')) {
      for (const p of hdr.split(',').map((s) => s.trim())) {
        if (p.startsWith('t=')) t = p.slice(2);
        else if (p.startsWith('v1=')) sigs.push(p.slice(3));
      }
    }
    if (sigs.length === 0) sigs.push(hdr.trim());
    if (t && !isFresh(t)) continue;

    const payloads = [bodyStr];
    if (t) payloads.unshift(`${t}.${bodyStr}`);
    if (whTs && isFresh(whTs)) payloads.unshift(`${whTs}.${bodyStr}`);
    if (whId && whTs && isFresh(whTs)) payloads.unshift(`${whId}.${whTs}.${bodyStr}`);

    for (const key of keys) {
      for (const data of payloads) {
        const b64 = crypto.createHmac('sha256', key).update(data).digest('base64');
        const hex = crypto.createHmac('sha256', key).update(data).digest('hex');
        if (sigs.some((s) => safeEq(s, b64) || safeEq(s, hex))) return true;
      }
    }
  }
  return false;
}

function getCreditsFromPayload(payload: Record<string, any>, payloadStr: string): number {
  const data = payload?.data || payload || {};
  const labelText = [
    data?.product?.title,
    data?.product?.name,
    data?.plan?.name,
    data?.plan?.title,
    data?.product_name,
    data?.plan_name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (labelText.includes('creator')) return 600;
  if (labelText.includes('basic')) return 220;
  if (labelText.includes('rider')) return 100;

  const hay = payloadStr.toLowerCase();
  if (/\b(5899|589900|creator)\b/.test(hay)) return 600;
  if (/\b(2899|289900|basic)\b/.test(hay)) return 220;
  if (/\b(2999|299900|230)\b/.test(hay)) return 230;
  if (/\b(1699|169900|130)\b/.test(hay)) return 130;
  if (/\b(849|84900|60)\b/.test(hay)) return 60;
  if (/\b(999|99900|rider)\b/.test(hay)) return 100;

  return 100;
}

function extractEmail(payload: Record<string, any>, payloadStr: string): string | null {
  const data = payload?.data || payload || {};
  const direct = String(
    data?.user?.email ||
      data?.member?.email ||
      data?.email ||
      data?.billing_details?.email ||
      data?.customer?.email ||
      data?.buyer?.email ||
      ''
  )
    .trim()
    .toLowerCase();
  if (direct && EMAIL_REGEX.test(direct)) return direct;

  const match = payloadStr.match(EMAIL_REGEX);
  return match ? match[0].toLowerCase() : null;
}

async function readRawBody(req: any): Promise<Buffer> {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body), 'utf8');
  if (req.readableEnded || req.complete) return Buffer.alloc(0);

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve) => {
    req.on('data', (c: Buffer | string) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve());
    req.on('error', () => resolve());
  });
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      return res.status(200).json({ ok: true });
    }

    const rawBody = await readRawBody(req);
    let payload: Record<string, any> = {};
    try {
      const text = rawBody.toString('utf8').trim();
      payload = text ? JSON.parse(text) : req.body && typeof req.body === 'object' ? req.body : {};
    } catch {
      payload = req.body && typeof req.body === 'object' ? req.body : {};
    }

    const payloadStr = JSON.stringify(payload || {});
    console.log('WHOP_PAYLOAD:', payloadStr);

    const eventType = String(payload?.type || payload?.event || payload?.action || '').toLowerCase();
    const data: Record<string, any> = payload?.data || payload || {};
    const paymentId = String(data?.payment_id || data?.id || payload?.id || '').trim();

    if (
      eventType &&
      !['payment.succeeded', 'payment_succeeded', 'membership.went_valid', 'membership_went_valid'].includes(eventType)
    ) {
      return res.status(200).json({ ok: true });
    }

    // Local HMAC verification only (zero network calls to api.whop.com, zero timeouts)
    const webhookSecret = (process.env.WHOP_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret || !verifyWebhookSignature(rawBody, req.headers || {}, webhookSecret)) {
      console.warn('[whop-webhook] Missing or invalid webhook signature; refusing to add credits.', {
        paymentId,
        eventType,
        hasWebhookSecret: Boolean(webhookSecret),
      });
      return res.status(200).json({ ok: true });
    }

    const buyerEmail = extractEmail(payload, payloadStr);
    const directUserId = String(
      data?.metadata?.userId || data?.metadata?.user_id || data?.metadata?.uid || ''
    ).trim();

    if (!directUserId && !buyerEmail) {
      console.log('FIRESTORE_UPDATE_RESULT:', { skipped: 'no user identifier' });
      return res.status(200).json({ ok: true });
    }

    const creditsToAdd = getCreditsFromPayload(payload, payloadStr);
    const auth = await getAdminToken();
    const projectId = (
      auth?.projectId ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
      process.env.FIREBASE_PROJECT_ID ||
      ''
    ).trim();
    const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').trim();

    if (!projectId) {
      console.error('FIRESTORE_UPDATE_RESULT:', { ok: false, error: 'Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID' });
      return res.status(200).json({ ok: true });
    }

    const authHeaders: Record<string, string> = auth?.token
      ? { Authorization: `Bearer ${auth.token}` }
      : {};
    const keyQuery = !auth?.token && apiKey ? `?key=${encodeURIComponent(apiKey)}` : '';

    let userId = directUserId;
    if (!userId && buyerEmail) {
      const qRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery${keyQuery}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'users' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'email' },
                  op: 'EQUAL',
                  value: { stringValue: buyerEmail },
                },
              },
              limit: 1,
            },
          }),
        }
      );

      if (!qRes.ok) {
        const qErr = await qRes.text().catch(() => '');
        console.log('FIRESTORE_UPDATE_RESULT:', {
          ok: false,
          step: 'runQuery',
          status: qRes.status,
          error: qErr.slice(0, 300),
        });
        return res.status(200).json({ ok: true });
      }

      const rows = (await qRes.json().catch(() => [])) as Array<{ document?: { name?: string } }>;
      const docName = Array.isArray(rows) ? rows.find((r) => r?.document?.name)?.document?.name : '';
      if (docName) userId = docName.split('/').pop() || '';
    }

    if (!userId) {
      console.log('FIRESTORE_UPDATE_RESULT:', { ok: false, skipped: 'user not found', email: buyerEmail });
      return res.status(200).json({ ok: true });
    }

    const base = `projects/${projectId}/databases/(default)/documents`;
    const nowIso = new Date().toISOString();
    const writes: any[] = [
      {
        update: {
          name: `${base}/users/${userId}`,
          fields: { updatedAt: { stringValue: nowIso } },
        },
        updateMask: { fieldPaths: ['updatedAt'] },
        updateTransforms: [
          { fieldPath: 'credits', increment: { integerValue: String(creditsToAdd) } },
        ],
      },
    ];

    if (auth?.token && paymentId) {
      const safeId = paymentId.replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 128);
      writes.unshift({
        update: {
          name: `${base}/processed_payments/${safeId}`,
          fields: {
            paymentId: { stringValue: safeId },
            userId: { stringValue: userId },
            email: { stringValue: buyerEmail || '' },
            creditsAdded: { integerValue: String(creditsToAdd) },
            processedAt: { stringValue: nowIso },
          },
        },
        currentDocument: { exists: false },
      });
    }

    const cRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:commit${keyQuery}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ writes }),
      }
    );

    const commitText = await cRes.text().catch(() => '');
    console.log('FIRESTORE_UPDATE_RESULT:', {
      ok: cRes.ok,
      status: cRes.status,
      userId,
      email: buyerEmail,
      creditsToAdd,
      paymentId,
      body: commitText.slice(0, 300),
    });
  } catch (err) {
    console.error('[whop-webhook] Error:', err instanceof Error ? err.message : String(err));
  }

  return res.status(200).json({ ok: true });
}
