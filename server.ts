import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { CAR_PRESETS, buildFinalPrompt } from './src/data/presets';
import type { AspectRatioOption, VehicleType, VideoOrder } from './src/types';
import {
  resolvePlanFromWhopEvent,
  sanitizeAllowedExtension,
  validateSafeMediaUrl,
} from './src/utils/studio';
import {
  hashPasswordScrypt,
  issueAdminToken,
  resolveConfinedPath,
  timingSafeEqualsString,
  verifyAdminToken,
  verifyPasswordScrypt,
  verifyWhopWebhookSignature,
} from './server/security';
import {
  UPLOADS_PHOTOS_DIR,
  UPLOADS_VIDEOS_DIR,
  addCreditsToSession,
  bindEmailToSession,
  consumeCredit,
  createOrderRecord,
  findOrderById,
  generateOrderId,
  getAdminPasswordHash,
  getOrCreateSession,
  getOrderIdByIdempotencyKey,
  listOrders,
  loadDatabase,
  recordIdempotencyOrder,
  setAdminPasswordHash,
  updateOrderById,
} from './server/storage';
import { submitWaveSpeedGeneration } from './server/wavespeed';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_PHOTO_EXTS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm', '.mov'] as const;

loadDatabase();

// Unified environment variable reader — single canonical name per setting
function getWhopConfig() {
  const enthusiast = (process.env.VITE_WHOP_PLAN_ENTHUSIAST || '').trim();
  const pro = (process.env.VITE_WHOP_PLAN_PRO || '').trim();
  const webhookSecret = (process.env.WHOP_WEBHOOK_SECRET || '').trim();
  return {
    enthusiast,
    pro,
    webhookSecret,
    configured: Boolean(enthusiast && pro),
  };
}

function getHeaderSessionId(req: Request): string | null {
  const headerVal = req.headers['x-session-id'];
  if (typeof headerVal === 'string' && headerVal.trim()) return headerVal.trim();
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = cookieHeader.match(/(?:^|;\s*)nws_sid=([^;]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'NextWallStreet') return true;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return false;
  try {
    const originHost = new URL(String(origin)).host;
    return originHost === String(host);
  } catch {
    return false;
  }
}

function setSessionCookie(req: Request, res: Response, sessionId: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = isHttps
    ? 'HttpOnly; Secure; SameSite=None; Partitioned; Path=/'
    : 'HttpOnly; Path=/';
  res.setHeader(
    'Set-Cookie',
    `nws_sid=${encodeURIComponent(sessionId)}; ${attrs}; Max-Age=${60 * 60 * 24 * 365}`
  );
}

function extractAdminBearer(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminBearer(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

/**
 * Converts a locally uploaded photo URL (/api/media/photos/<file>) into a clean
 * Base64 data URI payload ready for WaveSpeedAI / Kling / Wan API calls.
 * Leaves public https:// URLs untouched.
 */
function resolveWaveSpeedImagePayload(imageUrl: string): string {
  const localMatch = imageUrl.match(/^\/api\/media\/photos\/([a-zA-Z0-9._-]+)$/);
  if (!localMatch) {
    return imageUrl;
  }
  const fileName = localMatch[1];
  const ext = sanitizeAllowedExtension(fileName, ALLOWED_PHOTO_EXTS);
  if (!ext) {
    return imageUrl;
  }
  const resolved = resolveConfinedPath(UPLOADS_PHOTOS_DIR, fileName);
  if (!resolved || !fs.existsSync(resolved)) {
    return imageUrl;
  }
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const bytes = fs.readFileSync(resolved);
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

/**
 * Resolves a locally uploaded video clip (/api/media/videos/<file>) to a public
 * APP_URL when configured, or falls back to a Base64 data URI for small clips (<=10MB).
 */
function resolveWaveSpeedVideoPayload(videoUrl: string, req: Request): string {
  const localMatch = videoUrl.match(/^\/api\/media\/videos\/([a-zA-Z0-9._-]+)$/);
  if (!localMatch) {
    return videoUrl;
  }
  const fileName = localMatch[1];
  const ext = sanitizeAllowedExtension(fileName, ALLOWED_VIDEO_EXTS);
  if (!ext) {
    return videoUrl;
  }
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    return `${appUrl}${videoUrl}`;
  }
  const resolved = resolveConfinedPath(UPLOADS_VIDEOS_DIR, fileName);
  if (!resolved || !fs.existsSync(resolved)) {
    return videoUrl;
  }
  const stats = fs.statSync(resolved);
  if (stats.size <= 10 * 1024 * 1024) {
    const mime =
      ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4';
    return `data:${mime};base64,${fs.readFileSync(resolved).toString('base64')}`;
  }
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  return host ? `${proto}://${host}${videoUrl}` : videoUrl;
}

const clipUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_VIDEOS_DIR),
    filename: (_req, file, cb) => {
      const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_VIDEO_EXTS);
      if (!ext) {
        cb(new Error('Only MP4, MOV, and WebM video clips are supported.'), '');
        return;
      }
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_VIDEO_EXTS);
    if (!ext) {
      cb(new Error('Invalid video format. Upload .mp4, .mov, or .webm (max 50MB).'));
      return;
    }
    cb(null, true);
  },
});

const photoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_PHOTOS_DIR),
    filename: (_req, file, cb) => {
      const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_PHOTO_EXTS);
      if (!ext) {
        cb(new Error('Only JPG, PNG, and WebP images are supported.'), '');
        return;
      }
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_PHOTO_EXTS);
    if (!ext || !file.mimetype.startsWith('image/')) {
      cb(new Error('Invalid image file type.'));
      return;
    }
    cb(null, true);
  },
});

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_VIDEOS_DIR),
    filename: (_req, file, cb) => {
      const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_VIDEO_EXTS);
      if (!ext) {
        cb(new Error('Only MP4, WebM, and MOV videos are supported.'), '');
        return;
      }
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 120 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = sanitizeAllowedExtension(file.originalname, ALLOWED_VIDEO_EXTS);
    if (!ext) {
      cb(new Error('Invalid video file type. Use .mp4, .webm, or .mov.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Capture raw body strictly for Whop webhook HMAC signature verification
  app.use(
    express.json({
      limit: '15mb',
      verify: (req: any, _res, buf) => {
        if (req.originalUrl?.startsWith('/api/webhooks/whop')) {
          req.rawBody = buf;
        }
      },
    })
  );

  // Long-lived immutable caching + Range streaming for optimized demo videos & frame-0 posters
  app.use(['/demos', '/assets/aistudio'], (req: Request, res: Response, next: NextFunction) => {
    if (/\.(mp4|webm|jpg|jpeg|webp)$/i.test(req.path)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Accept-Ranges', 'bytes');
    }
    next();
  });

  // Controlled confined media serving route (photos & videos)
  app.get('/api/media/:bucket/:filename', (req: Request, res: Response) => {
    const { bucket, filename } = req.params;
    const baseDir =
      bucket === 'photos'
        ? UPLOADS_PHOTOS_DIR
        : bucket === 'videos'
        ? UPLOADS_VIDEOS_DIR
        : null;
    if (!baseDir) {
      res.status(404).end();
      return;
    }
    const allowedExts = bucket === 'photos' ? ALLOWED_PHOTO_EXTS : ALLOWED_VIDEO_EXTS;
    if (!sanitizeAllowedExtension(filename, allowedExts)) {
      res.status(400).json({ error: 'Invalid media filename.' });
      return;
    }
    const resolved = resolveConfinedPath(baseDir, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    if (req.query.download === '1') {
      res.download(resolved, filename);
      return;
    }
    res.sendFile(resolved);
  });

  // Persistent userSessionId + credit wallet info
  app.get('/api/session', (req: Request, res: Response) => {
    const incoming = getHeaderSessionId(req);
    const session = getOrCreateSession(incoming);
    const whop = getWhopConfig();
    setSessionCookie(req, res, session.sessionId);
    res.json({
      sessionId: session.sessionId,
      userSessionId: session.sessionId,
      customerEmail: session.customerEmail,
      credits: session.credits,
      activePlan: session.activePlan,
      whopConfigured: whop.configured,
      whopPlans: {
        enthusiast: whop.enthusiast,
        pro: whop.pro,
      },
    });
  });

  // Bind or recover customer email linked to persistent credits & orders
  app.post('/api/session/bind-email', (req: Request, res: Response) => {
    const incoming = getHeaderSessionId(req);
    const current = getOrCreateSession(incoming);
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const updated = bindEmailToSession(current.sessionId, rawEmail);
    const whop = getWhopConfig();
    setSessionCookie(req, res, updated.sessionId);
    res.json({
      sessionId: updated.sessionId,
      userSessionId: updated.sessionId,
      customerEmail: updated.customerEmail,
      credits: updated.credits,
      activePlan: updated.activePlan,
      whopConfigured: whop.configured,
      whopPlans: {
        enthusiast: whop.enthusiast,
        pro: whop.pro,
      },
    });
  });

  // Upload raw car or motorcycle video clip for V2V Clip Swap Studio (4–10s, max 50MB)
  app.post(
    '/api/upload-clip',
    clipUpload.single('clip'),
    (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'No video clip received.' });
        return;
      }
      res.json({
        url: `/api/media/videos/${req.file.filename}`,
        fileName: req.file.originalname,
        sizeBytes: req.file.size,
      });
    }
  );
  // Upload car photo (legacy compatibility)
  app.post(
    '/api/upload-photo',
    photoUpload.single('photo'),
    (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'No car photo received.' });
        return;
      }
      res.json({
        url: `/api/media/photos/${req.file.filename}`,
        fileName: req.file.originalname,
        sizeBytes: req.file.size,
      });
    }
  );

  // Whop Webhook Listener — credits exact buyer by userSessionId + email
  app.post('/api/webhooks/whop', (req: Request & { rawBody?: Buffer }, res: Response) => {
    const { webhookSecret, enthusiast, pro } = getWhopConfig();
    if (!webhookSecret) {
      res.status(503).json({
        error: 'Whop webhook secret is not configured on this server.',
      });
      return;
    }

    const sigHeader =
      (req.headers['whop-signature'] as string | undefined) ||
      (req.headers['x-whop-signature'] as string | undefined) ||
      (req.headers['webhook-signature'] as string | undefined);

    if (
      !verifyWhopWebhookSignature(
        req.rawBody || JSON.stringify(req.body),
        sigHeader,
        webhookSecret
      )
    ) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const payload = req.body ?? {};
    const eventType = String(payload.action || payload.type || payload.event || '').toLowerCase();
    const validEvents = ['payment.succeeded', 'membership.went_valid', 'membership_went_valid'];
    if (!validEvents.includes(eventType)) {
      res.status(200).json({ ignored: true, eventType });
      return;
    }

    const data = payload.data ?? payload;
    const planId =
      data?.plan_id || data?.plan?.id || data?.membership?.plan_id || undefined;
    const amountCents =
      typeof data?.final_amount === 'number'
        ? data.final_amount
        : typeof data?.subtotal === 'number'
        ? data.subtotal
        : typeof data?.amount === 'number'
        ? data.amount
        : undefined;

    const resolvedPlan = resolvePlanFromWhopEvent(planId, amountCents, { enthusiast, pro });
    if (!resolvedPlan) {
      res.status(400).json({ error: 'Unable to match webhook event to a credit plan.' });
      return;
    }

    const userSessionId = String(
      data?.metadata?.userSessionId ||
        data?.metadata?.user_session_id ||
        data?.metadata?.session_id ||
        data?.metadata?.sessionId ||
        data?.custom_fields?.userSessionId ||
        data?.custom_fields?.session_id ||
        ''
    ).trim();

    const customerEmail = String(
      data?.email || data?.customer_email || data?.user?.email || ''
    ).trim() || null;

    if (!userSessionId && !customerEmail) {
      res.status(400).json({ error: 'Missing userSessionId or customer email in webhook.' });
      return;
    }

    const eventId = String(payload?.id || data?.id || '').trim() || undefined;
    const result = addCreditsToSession(
      userSessionId,
      resolvedPlan.credits,
      resolvedPlan.plan,
      eventId,
      customerEmail
    );

    res.status(200).json({
      received: true,
      deduplicated: result.deduplicated,
      userSessionId: result.session.sessionId,
      customerEmail: result.session.customerEmail,
      credits: result.session.credits,
      plan: resolvedPlan.plan,
    });
  });

  // Server-side WaveSpeedAI generation with strict paywall, Base64 conversion,
  // idempotency lock, tier-based watermarking, and 4-key automatic rotation
  app.post('/api/generate', async (req: Request, res: Response) => {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Request origin rejected.' });
      return;
    }

    const sessionId = getHeaderSessionId(req);
    const session = getOrCreateSession(sessionId);
    setSessionCookie(req, res, session.sessionId);

    // Server-side idempotency guard against double-clicks / slow-network retries
    const idempotencyKey = String(req.headers['x-idempotency-key'] || '').trim();
    if (idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey)) {
      const existingOrderId = getOrderIdByIdempotencyKey(idempotencyKey);
      if (existingOrderId) {
        const existingOrder = findOrderById(existingOrderId);
        if (existingOrder) {
          res.status(200).json({
            order: existingOrder,
            credits: session.credits,
            deduplicated: true,
          });
          return;
        }
      }
    }

    // STRICT NO-FREE-TRIAL PAYWALL
    if (session.credits < 1) {
      res.status(402).json({
        error: 'Active credit required to generate a 4K video.',
        paywallRequired: true,
        credits: session.credits,
      });
      return;
    }

    const presetId = String(req.body?.presetId || '').trim();
    const aspectRatioRaw = String(req.body?.aspectRatio || '9:16').trim();
    const aspectRatio: AspectRatioOption = aspectRatioRaw === '16:9' ? '16:9' : '9:16';
    const vehicleTypeRaw = String(req.body?.vehicleType || 'car').trim();
    const vehicleType: VehicleType = vehicleTypeRaw === 'motorcycle' ? 'motorcycle' : 'car';
    const videoUrlRaw = String(req.body?.videoUrl || '').trim();
    const imageUrlRaw = String(req.body?.imageUrl || '').trim();
    const isVideoInput = Boolean(videoUrlRaw);
    const originalFileName = String(
      req.body?.fileName || (isVideoInput ? 'raw_clip.mp4' : 'driveway_car.jpg')
    ).slice(0, 120);

    const preset = CAR_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      res.status(400).json({ error: 'Selected scene preset does not exist.' });
      return;
    }

    const safeMedia = validateSafeMediaUrl(isVideoInput ? videoUrlRaw : imageUrlRaw);
    if (!safeMedia.valid) {
      res.status(400).json({
        error: isVideoInput
          ? 'Please upload a valid MP4/MOV/WebM video clip first.'
          : 'Please upload a valid car clip or photo first.',
      });
      return;
    }

    // Deduct 1 credit atomically before dispatching generation
    if (!consumeCredit(session.sessionId)) {
      res.status(402).json({
        error: 'Insufficient credits.',
        paywallRequired: true,
        credits: 0,
      });
      return;
    }

    const { prompt: promptUsed, negative_prompt: negativePromptUsed } =
      buildFinalPrompt(preset.id, aspectRatio, vehicleType);
    const waveSpeedPayload = isVideoInput
      ? resolveWaveSpeedVideoPayload(safeMedia.url, req)
      : resolveWaveSpeedImagePayload(safeMedia.url);
    const orderId = generateOrderId();
    const nowIso = new Date().toISOString();

    // Watermark badge on $19 Enthusiast plan; removed for $69 Pro plan
    const watermarkRequired = session.activePlan !== 'pro';

    const wsResult = await submitWaveSpeedGeneration({
      sourceMediaType: isVideoInput ? 'video' : 'image',
      mediaDataOrUrl: waveSpeedPayload,
      prompt: promptUsed,
      negativePrompt: negativePromptUsed,
      aspectRatio,
      vehicleType,
    });

    const newOrder: VideoOrder = {
      id: orderId,
      sessionId: session.sessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: wsResult.ok
        ? wsResult.videoUrl
          ? 'completed'
          : 'rendering'
        : 'queued_manual',
      presetId: preset.id,
      presetName: preset.title,
      aspectRatio,
      inputMediaType: isVideoInput ? 'video' : 'image',
      vehicleType,
      originalVideoUrl: isVideoInput ? safeMedia.url : undefined,
      originalImageUrl: isVideoInput ? preset.previewImage : safeMedia.url,
      originalFileName,
      videoUrl: wsResult.videoUrl,
      promptUsed,
      negativePromptUsed,
      provider: wsResult.ok ? 'wavespeed' : 'queue_manual',
      keySlotUsed: wsResult.keySlotUsed,
      providerJobId: wsResult.jobId,
      stageIndex: wsResult.ok ? (wsResult.videoUrl ? 3 : 2) : 1,
      watermarkRequired,
      estimatedWaitMinutes: wsResult.ok ? 1 : 12,
      notes: wsResult.ok
        ? 'Submitted to WaveSpeedAI V2V render cluster.'
        : 'High GPU Demand — queued for priority rendering.',
    };

    createOrderRecord(newOrder);
    if (idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey)) {
      recordIdempotencyOrder(idempotencyKey, orderId);
    }

    const updatedSession = getOrCreateSession(session.sessionId);
    res.status(201).json({
      order: newOrder,
      credits: updatedSession.credits,
    });
  });

  // Public customer order status lookup (supports live polling on /order/:id)
  app.get('/api/orders/:id', (req: Request, res: Response) => {
    const orderId = String(req.params.id || '').trim();
    const order = findOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  // Persistent customer order history scoped to userSessionId
  app.get('/api/my-orders', (req: Request, res: Response) => {
    const sessionId = getHeaderSessionId(req);
    if (!sessionId) {
      res.json({ orders: [] });
      return;
    }
    const orders = listOrders().filter((o) => o.sessionId === sessionId);
    res.json({ orders });
  });

  // --- Protected Admin Studio Auth & Controls (/admin, legacy /studio alias) ---
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_STUDIO_PASSWORD?.trim());
    const hashConfigured = Boolean(getAdminPasswordHash());
    res.json({
      needsSetup: !envConfigured && !hashConfigured,
      usesEnvPassword: envConfigured,
    });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_STUDIO_PASSWORD?.trim());
    const hashConfigured = Boolean(getAdminPasswordHash());
    if (envConfigured || hashConfigured) {
      res.status(403).json({ error: 'Admin password is already configured.' });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose a password with at least 8 characters.' });
      return;
    }
    setAdminPasswordHash(hashPasswordScrypt(password));
    res.status(201).json({ token: issueAdminToken() });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const submitted = String(req.body?.password || '');
    const envPass = process.env.ADMIN_STUDIO_PASSWORD?.trim();
    const storedHash = getAdminPasswordHash();

    let valid = false;
    if (envPass) {
      valid = timingSafeEqualsString(submitted, envPass);
    } else if (storedHash) {
      valid = verifyPasswordScrypt(submitted, storedHash);
    } else {
      res.status(409).json({
        error: 'Admin password has not been claimed yet. Complete first-run setup.',
        needsSetup: true,
      });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    res.json({ token: issueAdminToken() });
  });

  app.get('/api/admin/orders', requireAdmin, (_req: Request, res: Response) => {
    res.json({ orders: listOrders() });
  });

  app.post(
    '/api/admin/override',
    requireAdmin,
    videoUpload.single('video'),
    (req: Request, res: Response) => {
      const orderId = String(req.body?.orderId || '').trim();
      const rawVideoUrl = String(req.body?.videoUrl || '').trim();
      if (!orderId) {
        res.status(400).json({ error: 'Order ID is required.' });
        return;
      }

      const existing = findOrderById(orderId);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      let finalVideoUrl: string | null = null;
      if (req.file) {
        finalVideoUrl = `/api/media/videos/${req.file.filename}`;
      } else if (rawVideoUrl) {
        const checked = validateSafeMediaUrl(rawVideoUrl);
        if (!checked.valid) {
          res.status(400).json({ error: checked.error });
          return;
        }
        finalVideoUrl = checked.url;
      }

      if (!finalVideoUrl) {
        res.status(400).json({
          error: 'Upload an MP4/WebM file or provide a valid https:// video URL.',
        });
        return;
      }

      const updated = updateOrderById(orderId, {
        status: 'completed',
        videoUrl: finalVideoUrl,
        provider: 'admin_override',
        stageIndex: 3,
        notes: 'Manually overridden via Admin Studio and pushed live.',
      });

      res.json({ order: updated });
    }
  );

  // Multer & API error handler
  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      res.status(400).json({ error: err.message || 'Request failed.' });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const srcAssetsDir = path.resolve(process.cwd(), 'src', 'assets');
    app.use(express.static(distDir));
    if (fs.existsSync(srcAssetsDir)) {
      app.use('/src/assets', express.static(srcAssetsDir));
    }
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NextWallStreet server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NextWallStreet server:', err);
  process.exit(1);
});
