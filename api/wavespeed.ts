import crypto from 'node:crypto';

const VIDEO_CREDIT_COST = 10;
const DEFAULT_WAVESPEED_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/wavespeed-ai/wan-2.1/v2v-720p';
const FALLBACK_WAVESPEED_ENDPOINT =
  'https://api.wavespeed.ai/api/v3/kwaivgi/kling-v1.6-pro/video-to-video';

const PLACEHOLDER_KEY_VALUES = new Set([
  '',
  'your_key',
  'your_api_key',
  'changeme',
  'todo',
  'placeholder',
  'none',
]);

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
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
    };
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

function getWaveSpeedKeyEntries(): Array<{ key: string; index: number }> {
  const rawList = [
    process.env.WAVESPEED_API_KEY_1,
    process.env.WAVESPEED_API_KEY_2,
    process.env.WAVESPEED_API_KEY_3,
    process.env.WAVESPEED_API_KEY_4,
    process.env.WAVESPEED_API_KEY_5,
  ];
  const entries: Array<{ key: string; index: number }> = [];
  rawList.forEach((raw, index) => {
    const trimmed = String(raw || '').trim();
    if (trimmed && !PLACEHOLDER_KEY_VALUES.has(trimmed.toLowerCase())) {
      entries.push({ key: trimmed, index });
    }
  });
  return entries;
}

function shouldSwitchKey(status: number, bodyText: string): boolean {
  if (status === 401 || status === 402 || status === 403 || status === 429) return true;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('insufficient') ||
    lower.includes('balance') ||
    lower.includes('credit') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  );
}

function isSafeHttpsUrl(raw: unknown, allowedHosts?: string[]): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.)/.test(host)) return false;
    if (allowedHosts && !allowedHosts.includes(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function parseFirestoreNumber(field: any): number {
  if (!field) return 0;
  if (typeof field.integerValue === 'string') return Math.floor(Number(field.integerValue) || 0);
  if (typeof field.doubleValue === 'number') return Math.floor(field.doubleValue);
  return 0;
}

async function verifyFirebaseBearerToken(req: any): Promise<{ uid: string; email: string } | null> {
  const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken) return null;

  const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const user = data?.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: String(user.email || '').toLowerCase() };
  } catch {
    return null;
  }
}

async function readJsonBody(req: any): Promise<Record<string, any>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      return JSON.parse(req.body.toString('utf8'));
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  if (req.readableEnded || req.complete) return {};

  const chunks: Buffer[] = [];
  await new Promise<void>((resolve) => {
    req.on('data', (c: Buffer | string) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve());
    req.on('error', () => resolve());
  });
  try {
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function deductCreditsAtomically(params: {
  uid: string;
  cost: number;
  txId: string;
  projectId: string;
  token: string;
}): Promise<{ ok: true; balanceAfter: number } | { ok: false; reason: 'insufficient' | 'error'; balance?: number }> {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(params.projectId)}/databases/(default)/documents`;
  const headers = {
    Authorization: `Bearer ${params.token}`,
    'Content-Type': 'application/json',
  };

  try {
    // 1. Start atomic Firestore transaction
    const beginRes = await fetch(`${baseUrl}:beginTransaction`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ options: { readWrite: {} } }),
    });
    if (!beginRes.ok) return { ok: false, reason: 'error' };
    const { transaction } = (await beginRes.json()) as { transaction?: string };
    if (!transaction) return { ok: false, reason: 'error' };

    // 2. Read current user balance inside the transaction
    const userUrl = `${baseUrl}/users/${encodeURIComponent(params.uid)}?transaction=${encodeURIComponent(transaction)}`;
    const userRes = await fetch(userUrl, { headers });
    const userDoc = userRes.ok ? ((await userRes.json().catch(() => ({}))) as { fields?: Record<string, any> }) : null;
    const currentCredits = userDoc?.fields ? parseFirestoreNumber(userDoc.fields.credits) : 0;

    if (currentCredits < params.cost) {
      await fetch(`${baseUrl}:rollback`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ transaction }),
      }).catch(() => {});
      return { ok: false, reason: 'insufficient', balance: currentCredits };
    }

    // 3. Commit atomic decrement + ledger record
    const docBase = `projects/${params.projectId}/databases/(default)/documents`;
    const nowIso = new Date().toISOString();
    const commitRes = await fetch(`${baseUrl}:commit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        transaction,
        writes: [
          {
            update: {
              name: `${docBase}/users/${params.uid}`,
              fields: { updatedAt: { stringValue: nowIso } },
            },
            updateMask: { fieldPaths: ['updatedAt'] },
            updateTransforms: [
              { fieldPath: 'credits', increment: { integerValue: String(-params.cost) } },
            ],
          },
          {
            update: {
              name: `${docBase}/credit_ledger/${params.txId}`,
              fields: {
                txId: { stringValue: params.txId },
                userId: { stringValue: params.uid },
                type: { stringValue: 'deduct' },
                amount: { integerValue: String(-params.cost) },
                reason: { stringValue: 'wavespeed_render' },
                createdAt: { stringValue: nowIso },
              },
            },
            currentDocument: { exists: false },
          },
        ],
      }),
    });

    if (!commitRes.ok) return { ok: false, reason: 'error' };
    return { ok: true, balanceAfter: Math.max(0, currentCredits - params.cost) };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

async function refundCreditsAtomically(params: {
  uid: string;
  cost: number;
  refundTxId: string;
  reason: string;
  projectId: string;
  token: string;
}): Promise<{ refunded: boolean; balanceAfter?: number }> {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(params.projectId)}/databases/(default)/documents`;
  const headers = {
    Authorization: `Bearer ${params.token}`,
    'Content-Type': 'application/json',
  };
  const docBase = `projects/${params.projectId}/databases/(default)/documents`;
  const nowIso = new Date().toISOString();

  try {
    const commitRes = await fetch(`${baseUrl}:commit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `${docBase}/credit_ledger/${params.refundTxId}`,
              fields: {
                txId: { stringValue: params.refundTxId },
                userId: { stringValue: params.uid },
                type: { stringValue: 'refund' },
                amount: { integerValue: String(params.cost) },
                reason: { stringValue: params.reason },
                createdAt: { stringValue: nowIso },
              },
            },
            currentDocument: { exists: false },
          },
          {
            update: {
              name: `${docBase}/users/${params.uid}`,
              fields: { updatedAt: { stringValue: nowIso } },
            },
            updateMask: { fieldPaths: ['updatedAt'] },
            updateTransforms: [
              { fieldPath: 'credits', increment: { integerValue: String(params.cost) } },
            ],
          },
        ],
      }),
    });

    if (!commitRes.ok) return { refunded: false };

    const uRes = await fetch(`${baseUrl}/users/${encodeURIComponent(params.uid)}`, { headers });
    const uJson = uRes.ok ? ((await uRes.json().catch(() => ({}))) as { fields?: Record<string, any> }) : null;
    const balanceAfter = uJson?.fields ? parseFirestoreNumber(uJson.fields.credits) : undefined;
    return { refunded: true, balanceAfter };
  } catch {
    return { refunded: false };
  }
}

export default async function handler(req: any, res: any) {
  const keyEntries = getWaveSpeedKeyEntries();

  if (req.method === 'GET') {
    const requestId = String(req.query?.id || '').trim();
    const keyIndexRaw = req.query?.keyIndex;
    const requestedIndex =
      keyIndexRaw !== undefined && keyIndexRaw !== '' && /^\d+$/.test(String(keyIndexRaw))
        ? Number(keyIndexRaw)
        : -1;

    if (!requestId || !/^[a-zA-Z0-9_-]{4,128}$/.test(requestId)) {
      return res.status(400).json({ status: 'failed', error: 'Invalid WaveSpeed request id.' });
    }

    if (keyEntries.length === 0) {
      return res.status(503).json({
        status: 'failed',
        error: 'WaveSpeed API keys (WAVESPEED_API_KEY_1..5) are not configured on the server.',
      });
    }

    // Prioritize the exact key slot that created the job
    const orderedKeys = [
      ...keyEntries.filter((e) => e.index === requestedIndex),
      ...keyEntries.filter((e) => e.index !== requestedIndex),
    ];

    const pollUrl = `https://api.wavespeed.ai/api/v3/predictions/${encodeURIComponent(requestId)}/result`;
    let lastError = 'Could not check WaveSpeed render status.';

    for (const entry of orderedKeys) {
      try {
        const pollRes = await fetch(pollUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${entry.key}`,
          },
        });
        const text = await pollRes.text().catch(() => '');
        if (!pollRes.ok) {
          lastError = `WaveSpeed poll HTTP ${pollRes.status}`;
          if (pollRes.status === 401 || pollRes.status === 403 || pollRes.status === 404) {
            continue;
          }
          return res.status(200).json({
            status: 'rendering',
            requestId,
            usedKeyIndex: entry.index,
            videoUrl: null,
          });
        }

        const json = (text ? JSON.parse(text) : {}) as Record<string, any>;
        const data = json?.data && typeof json.data === 'object' ? json.data : json;
        const rawStatus = String(data?.status || json?.status || '').toLowerCase();
        const outputs = Array.isArray(data?.outputs)
          ? data.outputs
          : Array.isArray(json?.outputs)
          ? json.outputs
          : [];
        const firstOutput = typeof outputs[0] === 'string' ? outputs[0] : typeof data?.output === 'string' ? data.output : null;
        const validOutput = isSafeHttpsUrl(firstOutput) ? firstOutput : null;

        if (rawStatus === 'completed' || rawStatus === 'succeeded' || (validOutput && !rawStatus)) {
          return res.status(200).json({
            status: validOutput ? 'completed' : 'rendering',
            requestId,
            usedKeyIndex: entry.index,
            videoUrl: validOutput,
          });
        }

        if (rawStatus === 'failed' || rawStatus === 'error' || rawStatus === 'canceled') {
          const failMsg = String(data?.error || json?.message || 'WaveSpeed render failed.');
          // Refund atomically once if caller passes verified Firebase bearer token
          let refundedCredits: number | undefined;
          const authed = await verifyFirebaseBearerToken(req);
          const adminAuth = authed ? await getAdminToken() : null;
          const projectId = (
            adminAuth?.projectId ||
            process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
            process.env.FIREBASE_PROJECT_ID ||
            ''
          ).trim();
          if (authed && adminAuth?.token && projectId) {
            const refund = await refundCreditsAtomically({
              uid: authed.uid,
              cost: VIDEO_CREDIT_COST,
              refundTxId: `refund_${requestId}`.slice(0, 128),
              reason: 'wavespeed_render_failed',
              projectId,
              token: adminAuth.token,
            });
            refundedCredits = refund.balanceAfter;
          }
          return res.status(200).json({
            status: 'failed',
            requestId,
            usedKeyIndex: entry.index,
            videoUrl: null,
            error: failMsg,
            ...(typeof refundedCredits === 'number' ? { credits: refundedCredits } : {}),
          });
        }

        return res.status(200).json({
          status: 'rendering',
          requestId,
          usedKeyIndex: entry.index,
          videoUrl: null,
        });
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Network error polling WaveSpeed.';
      }
    }

    return res.status(200).json({
      status: 'rendering',
      requestId,
      error: lastError,
      videoUrl: null,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST or GET.' });
  }

  const body = await readJsonBody(req);
  const videoUrl = String(body?.videoUrl || body?.video || '').trim();
  const prompt = String(body?.prompt || '').trim();
  const aspectRatio = body?.aspectRatio === '16:9' || body?.aspect_ratio === '16:9' ? '16:9' : '9:16';

  if (!isSafeHttpsUrl(videoUrl)) {
    return res.status(400).json({
      error: 'A valid public HTTPS videoUrl (e.g., Cloudinary secure_url) is required.',
    });
  }

  if (!prompt || prompt.length < 3) {
    return res.status(400).json({ error: 'A render prompt is required.' });
  }

  if (keyEntries.length === 0) {
    return res.status(503).json({
      error: 'No WaveSpeed API keys configured. Set WAVESPEED_API_KEY_1..5 on the server.',
    });
  }

  // Verify authenticated user & atomically deduct credits before spending WaveSpeed quota
  const authed = await verifyFirebaseBearerToken(req);
  if (!authed) {
    return res.status(401).json({ error: 'Please sign in to generate videos.' });
  }

  const adminAuth = await getAdminToken();
  const projectId = (
    adminAuth?.projectId ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    ''
  ).trim();

  if (!adminAuth?.token || !projectId) {
    return res.status(503).json({
      error: 'Server credit service unavailable. Set FIREBASE_SERVICE_ACCOUNT_JSON on the server.',
    });
  }

  const txId = `ws_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const deduction = await deductCreditsAtomically({
    uid: authed.uid,
    cost: VIDEO_CREDIT_COST,
    txId,
    projectId,
    token: adminAuth.token,
  });

  if (!deduction.ok) {
    if (deduction.reason === 'insufficient') {
      return res.status(402).json({
        error: `Insufficient credits. You need ${VIDEO_CREDIT_COST} credits to generate a video.`,
        paywallRequired: true,
        credits: deduction.balance ?? 0,
      });
    }
    return res.status(503).json({ error: 'Could not verify credit balance. Please try again.' });
  }

  const configuredEndpoint = (
    process.env.WAVESPEED_V2V_ENDPOINT ||
    process.env.WAVESPEED_API_ENDPOINT ||
    DEFAULT_WAVESPEED_ENDPOINT
  ).trim();
  const primaryEndpoint = isSafeHttpsUrl(configuredEndpoint, ['api.wavespeed.ai'])
    ? configuredEndpoint
    : DEFAULT_WAVESPEED_ENDPOINT;

  const endpointsToTry =
    primaryEndpoint === FALLBACK_WAVESPEED_ENDPOINT
      ? [primaryEndpoint]
      : [primaryEndpoint, FALLBACK_WAVESPEED_ENDPOINT];

  const payload = {
    video: videoUrl,
    prompt,
    aspect_ratio: aspectRatio,
  };

  let lastReason = 'All WaveSpeed API keys failed.';
  let attempts = 0;

  for (const entry of keyEntries) {
    let switchToNextKey = false;

    for (const endpoint of endpointsToTry) {
      attempts += 1;
      try {
        const wsRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${entry.key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const rawText = await wsRes.text().catch(() => '');
        if (!wsRes.ok) {
          lastReason = `Key ${entry.index + 1} HTTP ${wsRes.status}: ${rawText.slice(0, 180)}`;
          if (shouldSwitchKey(wsRes.status, rawText)) {
            switchToNextKey = true;
            break;
          }
          continue;
        }

        const json = (rawText ? JSON.parse(rawText) : {}) as Record<string, any>;
        const data = json?.data && typeof json.data === 'object' ? json.data : json;
        const requestId = String(data?.id || json?.id || '').trim();
        const outputs = Array.isArray(data?.outputs)
          ? data.outputs
          : Array.isArray(json?.outputs)
          ? json.outputs
          : [];
        const firstOutput = typeof outputs[0] === 'string' ? outputs[0] : null;
        const videoOut = isSafeHttpsUrl(firstOutput) ? firstOutput : null;

        if (!requestId && !videoOut) {
          lastReason = `Key ${entry.index + 1} returned no prediction id.`;
          continue;
        }

        return res.status(200).json({
          ok: true,
          provider: 'wavespeed',
          requestId: requestId || txId,
          usedKeyIndex: entry.index,
          status: videoOut ? 'completed' : 'rendering',
          videoUrl: videoOut,
          credits: deduction.balanceAfter,
          creditCost: VIDEO_CREDIT_COST,
          attempts,
        });
      } catch (err) {
        lastReason = `Key ${entry.index + 1} network error: ${err instanceof Error ? err.message : String(err)}`;
        switchToNextKey = true;
        break;
      }
    }

    if (!switchToNextKey) {
      // Non-quota endpoint error — try next key anyway in case key permissions differ
      continue;
    }
  }

  // Refund credits atomically if all 5 WaveSpeed keys failed before starting a job
  const refund = await refundCreditsAtomically({
    uid: authed.uid,
    cost: VIDEO_CREDIT_COST,
    refundTxId: `refund_${txId}`,
    reason: 'wavespeed_all_keys_failed',
    projectId,
    token: adminAuth.token,
  });

  return res.status(502).json({
    error: `WaveSpeed render failed (${lastReason}). Your ${VIDEO_CREDIT_COST} credits were refunded.`,
    credits: refund.balanceAfter ?? deduction.balanceAfter + VIDEO_CREDIT_COST,
    refunded: refund.refunded,
    attempts,
  });
}
