import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { CAR_PRESETS, buildFinalPrompt } from './src/data/presets';
import {
  OVERLOOK_LOOK_PROMPTS,
  buildRideFxPrompt,
  getRideFxRecipe,
  sanitizeOverlookLookId,
  sanitizePlaceLabel,
  sanitizeStrength,
} from './src/data/ridefxRecipes';
import type { AspectRatioOption, VehicleType, VideoOrder } from './src/types';
import { VIDEO_CREDIT_COST } from './lib/credits';
import { matchWhopPaymentToCredits } from './lib/whop';
import wavespeedHandler from './api/wavespeed';
import {
  applyWhopCreditsAtomically,
  deductUserCreditsAtomically,
  isFirebaseAdminConfigured,
  refundUserCreditsAtomically,
  verifyFirebaseIdToken,
} from './server/firebaseAdmin';
import {
  resolvePlanFromWhopEvent,
  sanitizeAllowedExtension,
  validateSafeMediaUrl,
} from './src/utils/studio';
import {
  buildHiggsfieldPhotorealisticPrompt,
  getSubjectLockInstruction,
  isHiggsfieldConfigured,
  pollHiggsfieldRequestStatus,
  submitHiggsfieldVideoEdit,
} from './server/higgsfield';
import {
  getConfiguredCloudStorageProvider,
  uploadMediaToCloudStorage,
} from './server/storageUpload';
import {
  detectMediaTools,
  normalizeVideoForRender,
  probeVideoFile,
  resolveOptimalRenderDuration,
  safeUnlink,
  verifyImageMagicBytes,
  verifyVideoMagicBytes,
} from './server/media';
import {
  createRateLimiter,
  hashPasswordScrypt,
  issueAdminToken,
  resolveConfinedPath,
  sanitizePublicOrder,
  timingSafeEqualsString,
  validateExternalHttpsUrl,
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
  refundCredit,
  createOrderRecord,
  failOrderAndRefundOnce,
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
import {
  getWaveSpeedEngineSummary,
  pollWaveSpeedResult,
  submitWaveSpeedGeneration,
} from './server/wavespeed';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_PHOTO_EXTS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm', '.mov'] as const;

loadDatabase();

function isPaywallEnabled(): boolean {
  const raw = String(process.env.NEXT_PUBLIC_ENABLE_PAYWALL ?? 'false').trim().toLowerCase();
  return raw === 'true' || raw === '1';
}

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
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'NextWallStreet') return true;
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

// High-Shield sliding-window rate limiters (IP / session scoped)
const adminAuthLimiter = createRateLimiter(10, 15 * 60 * 1000);
const generateLimiter = createRateLimiter(10, 60 * 1000);
const uploadLimiter = createRateLimiter(15, 60 * 1000);
const emailBindLimiter = createRateLimiter(10, 15 * 60 * 1000);
const pollLimiter = createRateLimiter(60, 60 * 1000);

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function enforceRateLimit(
  limiter: ReturnType<typeof createRateLimiter>,
  key: string,
  res: Response,
  message: string
): boolean {
  const decision = limiter(key);
  if (!decision.allowed) {
    res.setHeader('Retry-After', String(decision.retryAfterSec));
    res.status(429).json({
      error: `${message} Try again in ${decision.retryAfterSec}s.`,
    });
    return false;
  }
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminBearer(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function resolveLocalVideoPathFromUrl(videoUrl: string): string | null {
  const localMatch = videoUrl.match(/^\/api\/media\/videos\/([a-zA-Z0-9._-]+)$/);
  if (!localMatch) return null;
  const fileName = localMatch[1];
  if (!sanitizeAllowedExtension(fileName, ALLOWED_VIDEO_EXTS)) return null;
  const resolved = resolveConfinedPath(UPLOADS_VIDEOS_DIR, fileName);
  return resolved && fs.existsSync(resolved) ? resolved : null;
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

/**
 * Resolves a local relative path (/api/media/... or /assets/...) or external URL
 * into a publicly accessible HTTPS URL suitable for Higgsfield API (`video_urls` / `image_urls`).
 */
function resolvePublicHttpsMediaUrl(rawUrl: string | undefined | null, req: Request): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  if (/^https:\/\//i.test(trimmed)) {
    const extCheck = validateExternalHttpsUrl(trimmed, { allowHttp: false });
    return extCheck.valid ? extCheck.url : null;
  }

  if (!trimmed.startsWith('/')) {
    return null;
  }

  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (configuredAppUrl && /^https:\/\//i.test(configuredAppUrl)) {
    const candidate = `${configuredAppUrl}${trimmed}`;
    const check = validateExternalHttpsUrl(candidate, { allowHttp: false });
    if (check.valid) return check.url;
  }

  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (hostHeader && (req.secure || protoHeader === 'https')) {
    const candidate = `https://${hostHeader}${trimmed}`;
    const check = validateExternalHttpsUrl(candidate, { allowHttp: false });
    if (check.valid) return check.url;
  }

  return null;
}

function resolveVideoExtFromUpload(file: Express.Multer.File): string | null {
  const fromName = sanitizeAllowedExtension(file.originalname || '', ALLOWED_VIDEO_EXTS);
  if (fromName) return fromName;
  const mime = (file.mimetype || '').trim().toLowerCase();
  if (mime === 'video/mp4' || mime === 'video/x-m4v') return '.mp4';
  if (mime === 'video/quicktime') return '.mov';
  if (mime === 'video/webm') return '.webm';
  return null;
}

const clipUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        fs.mkdirSync(UPLOADS_VIDEOS_DIR, { recursive: true });
        cb(null, UPLOADS_VIDEOS_DIR);
      } catch (err) {
        cb(err instanceof Error ? err : new Error('Upload directory unavailable.'), '');
      }
    },
    filename: (_req, file, cb) => {
      const ext = resolveVideoExtFromUpload(file);
      if (!ext) {
        cb(new Error('Only MP4, MOV, and WebM video clips are supported.'), '');
        return;
      }
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = resolveVideoExtFromUpload(file);
    if (!ext) {
      cb(new Error('Invalid video format. Upload .mp4, .mov, or .webm (max 50MB).'));
      return;
    }
    cb(null, true);
  },
});

const photoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        fs.mkdirSync(UPLOADS_PHOTOS_DIR, { recursive: true });
        cb(null, UPLOADS_PHOTOS_DIR);
      } catch (err) {
        cb(err instanceof Error ? err : new Error('Upload directory unavailable.'), '');
      }
    },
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
  app.disable('x-powered-by');

  // High-Shield baseline HTTP security headers (iframe-compatible for preview environments)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Capture raw body strictly for Whop webhook HMAC signature verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req: any, _res, buf) => {
        if (
          req.originalUrl?.startsWith('/api/webhooks/whop') ||
          req.originalUrl?.startsWith('/api/whop/webhook')
        ) {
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
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.query.download === '1') {
      const safeDownloadName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.download(resolved, safeDownloadName);
      return;
    }
    res.sendFile(resolved);
  });

  // Public operational health endpoint (zero secrets exposed)
  app.get('/api/health', async (_req: Request, res: Response) => {
    const [mediaTools, wsEngine] = await Promise.all([
      detectMediaTools(),
      Promise.resolve(getWaveSpeedEngineSummary()),
    ]);
    const higgsfieldReady = isHiggsfieldConfigured();
    res.json({
      ok: true,
      uptimeSec: Math.floor(process.uptime()),
      engine: higgsfieldReady
        ? 'higgsfield_pro_ready'
        : wsEngine.healthyKeys > 0
        ? 'ready'
        : wsEngine.configuredKeys > 0
        ? 'cooling_down'
        : 'queue_fallback',
      higgsfieldConfigured: higgsfieldReady,
      paywallEnabled: isPaywallEnabled(),
      cloudStorageProvider: getConfiguredCloudStorageProvider(),
      mediaTools,
    });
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
      paywallEnabled: isPaywallEnabled(),
      higgsfieldConfigured: isHiggsfieldConfigured(),
      whopPlans: {
        enthusiast: whop.enthusiast,
        pro: whop.pro,
      },
    });
  });

  // Bind or recover customer email linked to persistent credits & orders
  app.post('/api/session/bind-email', (req: Request, res: Response) => {
    if (
      !enforceRateLimit(
        emailBindLimiter,
        `email:${getClientIp(req)}`,
        res,
        'Too many email update attempts.'
      )
    ) {
      return;
    }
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
      paywallEnabled: isPaywallEnabled(),
      higgsfieldConfigured: isHiggsfieldConfigured(),
      whopPlans: {
        enthusiast: whop.enthusiast,
        pro: whop.pro,
      },
    });
  });

  // Shared video upload & normalization pipeline:
  // - magic-byte verification & ffprobe inspection
  // - automatic trim to first 10 seconds + H.264 yuv420p +faststart (Higgsfield limit)
  // - uploads to configured cloud storage (Vercel Blob / Supabase / Cloudflare R2)
  //   or falls back to public HTTPS APP_URL
  const handleVideoClipUpload = async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'No video clip received. Select an MP4, MOV, or WebM file.' });
      return;
    }

    try {
      if (!verifyVideoMagicBytes(req.file.path)) {
        safeUnlink(req.file.path);
        res.status(400).json({
          error: 'Invalid video file signature. Please upload a real .mp4, .mov, or .webm clip.',
        });
        return;
      }

      const probed = await probeVideoFile(req.file.path);
      if (!probed.ok) {
        safeUnlink(req.file.path);
        res.status(400).json({
          error: probed.error || 'Unable to inspect uploaded video clip.',
        });
        return;
      }

      const originalDurationSec =
        probed.durationSec > 0 ? Math.round(probed.durationSec * 100) / 100 : 5;
      const normalized = await normalizeVideoForRender(req.file.path, probed, 10);
      const finalSizeBytes = fs.existsSync(normalized.filePath)
        ? fs.statSync(normalized.filePath).size
        : req.file.size;

      const localUrl = `/api/media/videos/${normalized.fileName}`;
      const cloudUpload = await uploadMediaToCloudStorage(normalized.filePath, 'videos');
      const publicHttpsUrl =
        cloudUpload?.publicUrl || resolvePublicHttpsMediaUrl(localUrl, req) || null;
      const effectiveUrl = cloudUpload?.publicUrl || localUrl;

      res.json({
        url: effectiveUrl,
        videoUrl: publicHttpsUrl || effectiveUrl,
        localUrl,
        fileName: req.file.originalname || normalized.fileName,
        sizeBytes: finalSizeBytes,
        durationSec: normalized.finalDurationSec > 0 ? normalized.finalDurationSec : originalDurationSec,
        originalDurationSec,
        trimmedTo10s: normalized.trimmed,
        width: probed.width,
        height: probed.height,
        fps: probed.fps,
        codec: normalized.normalized ? 'h264' : probed.codec,
        normalized: normalized.normalized,
        storageProvider: cloudUpload?.provider || 'local_app_url',
        isPublicHttps: Boolean(publicHttpsUrl),
      });
    } catch (err) {
      safeUnlink(req.file.path);
      console.error(
        '[NextWallStreet] Video upload error:',
        err instanceof Error ? err.message : 'unknown'
      );
      res.status(500).json({
        error: 'Server could not process this video clip. Try a shorter H.264 MP4 file.',
      });
    }
  };

  const uploadRateGuard = (req: Request, res: Response, next: NextFunction) => {
    if (
      !enforceRateLimit(
        uploadLimiter,
        `clip:${getClientIp(req)}`,
        res,
        'Too many video uploads.'
      )
    ) {
      return;
    }
    next();
  };

  // Accept either "file" or "clip" multipart field on /api/upload and /api/upload-clip
  const videoUploadFields = clipUpload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'clip', maxCount: 1 },
  ]);

  const attachSingleUploadedFile = (req: Request, _res: Response, next: NextFunction) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    if (!req.file && files) {
      req.file = files.clip?.[0] || files.file?.[0];
    }
    next();
  };

  app.post('/api/upload', uploadRateGuard, videoUploadFields, attachSingleUploadedFile, handleVideoClipUpload);
  app.post('/api/upload-clip', uploadRateGuard, videoUploadFields, attachSingleUploadedFile, handleVideoClipUpload);

  // Upload reference photo (strict magic-byte check + optional cloud storage upload)
  app.post(
    '/api/upload-photo',
    (req: Request, res: Response, next: NextFunction) => {
      if (
        !enforceRateLimit(
          uploadLimiter,
          `photo:${getClientIp(req)}`,
          res,
          'Too many photo uploads.'
        )
      ) {
        return;
      }
      next();
    },
    photoUpload.single('photo'),
    async (req: Request, res: Response) => {
      if (!req.file) {
        res.status(400).json({ error: 'No reference photo received.' });
        return;
      }
      if (!verifyImageMagicBytes(req.file.path)) {
        safeUnlink(req.file.path);
        res.status(400).json({
          error: 'Invalid image file signature. Upload a real JPG, PNG, or WebP photo.',
        });
        return;
      }
      const localUrl = `/api/media/photos/${req.file.filename}`;
      const cloudUpload = await uploadMediaToCloudStorage(req.file.path, 'photos');
      const effectiveUrl = cloudUpload?.publicUrl || localUrl;
      res.json({
        url: effectiveUrl,
        imageUrl: cloudUpload?.publicUrl || resolvePublicHttpsMediaUrl(localUrl, req) || localUrl,
        fileName: req.file.originalname,
        sizeBytes: req.file.size,
        storageProvider: cloudUpload?.provider || 'local_app_url',
      });
    }
  );

  // Shared Whop Webhook Listener (/api/whop/webhook & /api/webhooks/whop)
  // Verifies WHOP_WEBHOOK_SECRET HMAC signature, matches exact 6-tier credit packages,
  // and atomically increments Firestore users/{userId}.credits with payment_id idempotency.
  const handleWhopWebhook = async (req: Request & { rawBody?: Buffer }, res: Response) => {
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

    let data: Record<string, any> = payload.data ?? payload;
    const paymentId = String(data?.payment_id || data?.id || payload?.id || '').trim();

    let amountCents =
      typeof data?.final_amount === 'number'
        ? data.final_amount
        : typeof data?.subtotal === 'number'
        ? data.subtotal
        : typeof data?.amount === 'number'
        ? data.amount
        : undefined;

    let firebaseUserId = String(
      data?.metadata?.userId ||
        data?.metadata?.user_id ||
        data?.metadata?.uid ||
        data?.custom_fields?.userId ||
        data?.custom_fields?.user_id ||
        ''
    ).trim();

    let customerEmail =
      String(data?.email || data?.customer_email || data?.user?.email || '').trim().toLowerCase() ||
      null;

    // Optional enrichment from Whop REST API when WHOP_API_KEY is configured and fields are missing
    const whopApiKey = (process.env.WHOP_API_KEY || '').trim();
    if (
      whopApiKey &&
      paymentId &&
      /^[a-zA-Z0-9_-]{4,120}$/.test(paymentId) &&
      (!firebaseUserId || amountCents === undefined || !customerEmail)
    ) {
      const apiUrl = `https://api.whop.com/api/v5/payments/${encodeURIComponent(paymentId)}`;
      const urlCheck = validateExternalHttpsUrl(apiUrl, {
        allowedHosts: ['api.whop.com'],
        allowHttp: false,
      });
      if (urlCheck.valid) {
        try {
          const whopRes = await fetch(urlCheck.url, {
            method: 'GET',
            headers: { Authorization: `Bearer ${whopApiKey}` },
            signal: AbortSignal.timeout(10000),
          });
          if (whopRes.ok) {
            const enriched = (await whopRes.json().catch(() => ({}))) as Record<string, any>;
            data = { ...data, ...enriched };
            if (amountCents === undefined) {
              if (typeof enriched?.final_amount === 'number') amountCents = enriched.final_amount;
              else if (typeof enriched?.subtotal === 'number') amountCents = enriched.subtotal;
              else if (typeof enriched?.amount === 'number') amountCents = enriched.amount;
            }
            if (!firebaseUserId) {
              firebaseUserId = String(
                enriched?.metadata?.userId || enriched?.metadata?.user_id || ''
              ).trim();
            }
            if (!customerEmail) {
              customerEmail =
                String(enriched?.email || enriched?.user?.email || '').trim().toLowerCase() || null;
            }
          }
        } catch {
          // Continue with webhook payload values on transient Whop API fetch failure
        }
      }
    }

    const planIdRaw =
      data?.plan_id || data?.plan?.id || data?.membership?.plan_id || undefined;
    const productName = [
      data?.product?.title,
      data?.product?.name,
      data?.plan?.title,
      data?.plan?.name,
      data?.plan?.internal_notes,
      data?.product?.description,
      Array.isArray(data?.line_items)
        ? data.line_items.map((li: any) => li?.title || li?.name || '').join(' ')
        : '',
    ]
      .filter(Boolean)
      .join(' ')
      .trim();
    const productUrl = String(data?.checkout_url || data?.plan?.url || '').trim();

    const currency = String(data?.currency || 'inr').trim().toLowerCase();

    const matchedProduct = matchWhopPaymentToCredits({
      amountCents,
      currency,
      planId: planIdRaw,
      productName,
      productUrl,
    });
    const fallbackPlan = !matchedProduct
      ? resolvePlanFromWhopEvent(planIdRaw, amountCents, { enthusiast, pro })
      : null;

    const creditsToAdd = matchedProduct?.credits ?? fallbackPlan?.credits ?? 0;
    const resolvedPlanId = matchedProduct?.planId ?? fallbackPlan?.plan ?? null;
    const productKey = matchedProduct?.key ?? resolvedPlanId ?? 'custom';

    if (!creditsToAdd || !resolvedPlanId) {
      res.status(400).json({ error: 'Unable to match webhook event to a credit package.' });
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

    if (!firebaseUserId && !userSessionId && !customerEmail) {
      res.status(400).json({ error: 'Missing userId, userSessionId, or customer email in webhook.' });
      return;
    }

    const effectivePaymentId = paymentId || `whop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // 1. Atomic idempotent Firestore update on users/{userId}
    let firestoreResult: {
      ok: boolean;
      deduplicated: boolean;
      userId: string;
      credits?: number;
      error?: string;
    } | null = null;

    if (isFirebaseAdminConfigured() && (firebaseUserId || customerEmail)) {
      try {
        firestoreResult = await applyWhopCreditsAtomically({
          paymentId: effectivePaymentId,
          userId: firebaseUserId || null,
          email: customerEmail,
          credits: creditsToAdd,
          productKey,
          planId: resolvedPlanId,
          amountCents,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Firestore transaction failed.';
        res.status(503).json({
          error: `Could not credit Firestore user balance: ${msg}`,
        });
        return;
      }
    }

    // 2. Mirror into server session store for seamless compatibility with /api/session
    const sessionResult = addCreditsToSession(
      userSessionId || firebaseUserId,
      creditsToAdd,
      resolvedPlanId,
      effectivePaymentId,
      customerEmail
    );

    res.status(200).json({
      received: true,
      paymentId: effectivePaymentId,
      product: productKey,
      creditsAdded: firestoreResult?.deduplicated || sessionResult.deduplicated ? 0 : creditsToAdd,
      deduplicated: Boolean(firestoreResult?.deduplicated || sessionResult.deduplicated),
      userId: firestoreResult?.userId || firebaseUserId || null,
      userSessionId: sessionResult.session.sessionId,
      customerEmail: customerEmail || sessionResult.session.customerEmail,
      credits:
        typeof firestoreResult?.credits === 'number'
          ? firestoreResult.credits
          : sessionResult.session.credits,
      plan: resolvedPlanId,
      firestoreUpdated: Boolean(firestoreResult?.ok),
    });
  };

  app.post('/api/whop/webhook', (req: Request & { rawBody?: Buffer }, res: Response) => {
    void handleWhopWebhook(req, res);
  });

  app.post('/api/webhooks/whop', (req: Request & { rawBody?: Buffer }, res: Response) => {
    void handleWhopWebhook(req, res);
  });

  app.post('/api/wavespeed', (req: Request, res: Response) => {
    void wavespeedHandler(req, res);
  });

  app.get('/api/wavespeed', (req: Request, res: Response) => {
    void wavespeedHandler(req, res);
  });

  // Helper: verifies Firebase ID token and blocks forged req.body.userId claims
  const resolveVerifiedFirebaseUser = async (
    req: Request,
    requireAuth: boolean
  ): Promise<
    | { ok: true; user: { uid: string; email?: string | null } | null }
    | { ok: false; status: number; error: string }
  > => {
    const authHeader = String(req.headers.authorization || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const claimedUserId = String(req.body?.userId || '').trim();

    if (!isFirebaseAdminConfigured()) {
      return { ok: true, user: null };
    }

    if (!token) {
      if (requireAuth || claimedUserId) {
        return {
          ok: false,
          status: 401,
          error: 'Please sign in with your account to generate videos.',
        };
      }
      return { ok: true, user: null };
    }

    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      return {
        ok: false,
        status: 401,
        error: 'Session expired or invalid token. Please sign in again.',
      };
    }

    if (claimedUserId && claimedUserId !== verified.uid) {
      return {
        ok: false,
        status: 403,
        error: 'Authenticated user mismatch.',
      };
    }

    return { ok: true, user: verified };
  };

  // Server-side WaveSpeedAI generation with strict paywall, Base64 conversion,
  // idempotency lock, tier-based watermarking, and 5-key automatic rotation
  app.post('/api/generate', async (req: Request, res: Response) => {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Request origin rejected.' });
      return;
    }

    const sessionId = getHeaderSessionId(req);
    const session = getOrCreateSession(sessionId);
    setSessionCookie(req, res, session.sessionId);

    if (
      !enforceRateLimit(
        generateLimiter,
        `gen:${session.sessionId}:${getClientIp(req)}`,
        res,
        'Too many render requests.'
      )
    ) {
      return;
    }

    // Server-side idempotency guard against double-clicks / slow-network retries
    const idempotencyKey = String(req.headers['x-idempotency-key'] || '').trim();
    if (idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey)) {
      const existingOrderId = getOrderIdByIdempotencyKey(idempotencyKey);
      if (existingOrderId) {
        const existingOrder = findOrderById(existingOrderId);
        if (existingOrder) {
          res.status(200).json({
            order: sanitizePublicOrder(existingOrder),
            credits: session.credits,
            deduplicated: true,
          });
          return;
        }
      }
    }

    // Paywall toggle via NEXT_PUBLIC_ENABLE_PAYWALL (strictly enforced whenever Firebase user is signed in)
    const paywallActive = isPaywallEnabled();
    const creditCost = VIDEO_CREDIT_COST;

    const authCheck = await resolveVerifiedFirebaseUser(req, paywallActive);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const verifiedFirebaseUser = authCheck.user;
    const enforceFirestoreCredits = Boolean(verifiedFirebaseUser && isFirebaseAdminConfigured());

    if (!enforceFirestoreCredits && paywallActive && session.credits < creditCost) {
      res.status(402).json({
        error: `Insufficient credits. Need ${creditCost} credits to generate a video.`,
        paywallRequired: true,
        requiredCredits: creditCost,
        credits: session.credits,
      });
      return;
    }

    const recipeIdRaw = String(req.body?.recipeId || '').trim();
    const presetIdRaw = String(req.body?.presetId || '').trim();
    const aspectRatioRaw = String(req.body?.aspectRatio || '9:16').trim();
    const aspectRatio: AspectRatioOption = aspectRatioRaw === '16:9' ? '16:9' : '9:16';
    const vehicleTypeRaw = String(req.body?.vehicleType || '').trim();
    const videoUrlRaw = String(req.body?.videoUrl || '').trim();
    const imageUrlRaw = String(req.body?.imageUrl || '').trim();
    const referenceImageUrlRaw = String(req.body?.referenceImageUrl || '').trim();
    const isVideoInput = Boolean(videoUrlRaw);
    const originalFileName = String(
      req.body?.fileName || (isVideoInput ? 'raw_clip.mp4' : 'ride_photo.jpg')
    ).slice(0, 120);

    const matchedRecipe = getRideFxRecipe(recipeIdRaw) || getRideFxRecipe(presetIdRaw);
    const legacyPreset = !matchedRecipe
      ? CAR_PRESETS.find((p) => p.id === presetIdRaw)
      : undefined;

    if (!matchedRecipe && !legacyPreset) {
      res.status(400).json({ error: 'Selected NextWallStreet recipe does not exist.' });
      return;
    }

    const vehicleType: VehicleType =
      vehicleTypeRaw === 'motorcycle'
        ? 'motorcycle'
        : vehicleTypeRaw === 'car'
        ? 'car'
        : matchedRecipe
        ? matchedRecipe.defaultVehicle
        : 'motorcycle';

    const safeMedia = validateSafeMediaUrl(isVideoInput ? videoUrlRaw : imageUrlRaw);
    if (!safeMedia.valid) {
      res.status(400).json({
        error: isVideoInput
          ? 'Please upload a valid MP4/MOV/WebM video clip first.'
          : 'Please upload a valid video clip or photo first.',
      });
      return;
    }
    if (!safeMedia.url.startsWith('/api/media/')) {
      const extMediaCheck = validateExternalHttpsUrl(safeMedia.url, { allowHttp: false });
      if (!extMediaCheck.valid) {
        res.status(400).json({ error: extMediaCheck.error });
        return;
      }
    }

    let safeReferenceUrl: string | undefined;
    if (referenceImageUrlRaw) {
      const checkedRef = validateSafeMediaUrl(referenceImageUrlRaw);
      if (!checkedRef.valid) {
        res.status(400).json({
          error: 'Optional reference image must be a valid uploaded photo or https:// URL.',
        });
        return;
      }
      if (!checkedRef.url.startsWith('/api/media/')) {
        const extRefCheck = validateExternalHttpsUrl(checkedRef.url, { allowHttp: false });
        if (!extRefCheck.valid) {
          res.status(400).json({ error: extRefCheck.error });
          return;
        }
      }
      safeReferenceUrl = checkedRef.url;
    }

    const requestedLookId = sanitizeOverlookLookId(req.body?.lookId);
    const requestedStrength = sanitizeStrength(
      req.body?.strength,
      matchedRecipe?.defaultStrength ?? 0.75
    );
    const requestedPlaceLabel = sanitizePlaceLabel(req.body?.placeLabel);

    const orderId = generateOrderId();
    const creditTxId = `gen_${idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey) ? idempotencyKey : orderId}`;
    let remainingCredits = session.credits;
    let firestoreCharged = false;
    let sessionCharged = false;

    // Atomic deduction via Firestore runTransaction (never allows negative balance or parallel bypass)
    if (enforceFirestoreCredits && verifiedFirebaseUser) {
      let txResult;
      try {
        txResult = await deductUserCreditsAtomically({
          userId: verifiedFirebaseUser.uid,
          cost: creditCost,
          txId: creditTxId,
          orderId,
          reason: `Video generation (${matchedRecipe?.id || legacyPreset?.id || 'video'})`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Credit verification failed.';
        res.status(503).json({ error: `Could not verify credit balance: ${msg}` });
        return;
      }

      if (!txResult.ok) {
        res.status(txResult.insufficient ? 402 : 400).json({
          error: txResult.error || 'Insufficient credits.',
          paywallRequired: txResult.insufficient,
          requiredCredits: creditCost,
          credits: txResult.credits,
        });
        return;
      }

      remainingCredits = txResult.credits;
      firestoreCharged = !txResult.deduplicated;
    } else if (paywallActive) {
      if (!consumeCredit(session.sessionId, creditCost)) {
        res.status(402).json({
          error: `Insufficient credits. Need ${creditCost} credits.`,
          paywallRequired: true,
          requiredCredits: creditCost,
          credits: session.credits,
        });
        return;
      }
      sessionCharged = true;
      remainingCredits = Math.max(0, session.credits - creditCost);
    }

    const refundChargeIfNeeded = async (reason: string): Promise<number> => {
      if (firestoreCharged && verifiedFirebaseUser) {
        firestoreCharged = false;
        const refunded = await refundUserCreditsAtomically({
          userId: verifiedFirebaseUser.uid,
          cost: creditCost,
          txId: creditTxId,
          orderId,
          reason,
        }).catch(() => ({ ok: false, refunded: false, credits: remainingCredits }));
        if (typeof refunded.credits === 'number') {
          remainingCredits = refunded.credits;
        }
      } else if (sessionCharged) {
        sessionCharged = false;
        refundCredit(session.sessionId, creditCost);
        remainingCredits = getOrCreateSession(session.sessionId).credits;
      }
      return remainingCredits;
    };

    let promptUsed: string;
    let negativePromptUsed: string;
    let orderPresetId: string;
    let orderPresetName: string;
    let orderPreviewImage: string;
    let effectiveLookId = requestedLookId;
    let effectivePlaceLabel = requestedPlaceLabel;

    if (matchedRecipe) {
      const built = buildRideFxPrompt({
        recipeId: matchedRecipe.id,
        vehicleType,
        aspectRatio,
        lookId: requestedLookId,
        strength: requestedStrength,
        placeLabel: requestedPlaceLabel,
      });
      promptUsed = built.prompt;
      negativePromptUsed = built.negative_prompt;
      orderPresetId = matchedRecipe.id;
      orderPresetName = matchedRecipe.title;
      orderPreviewImage = matchedRecipe.thumbnailImage;
      effectiveLookId = built.lookId;
      effectivePlaceLabel = built.placeLabel;
    } else {
      const builtLegacy = buildFinalPrompt(legacyPreset!.id, aspectRatio, vehicleType);
      promptUsed = builtLegacy.prompt;
      negativePromptUsed = builtLegacy.negative_prompt;
      orderPresetId = legacyPreset!.id;
      orderPresetName = legacyPreset!.title;
      orderPreviewImage = legacyPreset!.previewImage;
    }

    const waveSpeedPayload = isVideoInput
      ? resolveWaveSpeedVideoPayload(safeMedia.url, req)
      : resolveWaveSpeedImagePayload(safeMedia.url);
    const referenceImagePayload = safeReferenceUrl
      ? resolveWaveSpeedImagePayload(safeReferenceUrl)
      : undefined;

    // Match WaveSpeed output duration cleanly to the uploaded clip's real duration (5s or 10s)
    let optimalDurationSec: 5 | 10 = 5;
    let sourceDurationSec: number | undefined;
    let sourceResolution: string | undefined;
    if (isVideoInput) {
      const localPath = resolveLocalVideoPathFromUrl(safeMedia.url);
      if (localPath) {
        const probed = await probeVideoFile(localPath);
        if (probed.ok) {
          sourceDurationSec = probed.durationSec;
          if (probed.width > 0 && probed.height > 0) {
            sourceResolution = `${probed.width}x${probed.height}`;
          }
          optimalDurationSec = resolveOptimalRenderDuration(probed.durationSec);
        }
      }
    }

    const nowIso = new Date().toISOString();

    // Watermark badge on lower plans; removed for Creator (pro) plan
    const watermarkRequired = session.activePlan !== 'pro';

    // 1) Primary maximum-quality render engine: Official Higgsfield API (kling-video/omni/video-edit, mode: "pro")
    let orderStatus: VideoOrder['status'] = 'queued_manual';
    let orderProvider: VideoOrder['provider'] = 'queue_manual';
    let orderProviderJobId: string | null = null;
    let orderVideoUrl: string | null = null;
    let orderKeySlotUsed: number | null = null;
    let orderStageIndex = 1;
    let orderEstimatedWait = 12;
    let orderNotes = 'High GPU Demand — queued for priority rendering.';
    let finalPromptUsed = promptUsed;

    const publicVideoHttpsUrl = isVideoInput
      ? resolvePublicHttpsMediaUrl(safeMedia.url, req)
      : null;

    const presetRefRelative =
      effectiveLookId && OVERLOOK_LOOK_PROMPTS[effectiveLookId]
        ? OVERLOOK_LOOK_PROMPTS[effectiveLookId].image
        : matchedRecipe?.thumbnailImage || legacyPreset?.previewImage || null;

    const publicRefImageHttpsUrl =
      resolvePublicHttpsMediaUrl(safeReferenceUrl, req) ||
      resolvePublicHttpsMediaUrl(presetRefRelative, req);

    const userThemeOrPrompt = matchedRecipe
      ? [
          matchedRecipe.title,
          effectiveLookId ? `${effectiveLookId} lighting and weather` : null,
          effectivePlaceLabel ? effectivePlaceLabel : null,
          matchedRecipe.basePrompt,
        ]
          .filter(Boolean)
          .join('. ')
      : legacyPreset?.scenePrompt || legacyPreset?.title || orderPresetName;

    let generationFailedError: string | null = null;
    try {
      if (isVideoInput && isHiggsfieldConfigured() && publicVideoHttpsUrl) {
        const hfResult = await submitHiggsfieldVideoEdit({
          inputVideoUrl: publicVideoHttpsUrl,
          backgroundReferenceImageUrl: publicRefImageHttpsUrl,
          themeOrPrompt: userThemeOrPrompt,
          aspectRatio,
          vehicleType,
        });

        finalPromptUsed = hfResult.enhancedPrompt;

        if (hfResult.ok) {
          orderProvider = 'higgsfield';
          orderProviderJobId = hfResult.requestId;
          orderVideoUrl = hfResult.videoUrl;
          orderStatus = hfResult.videoUrl ? 'completed' : 'rendering';
          orderStageIndex = hfResult.videoUrl ? 3 : 2;
          orderEstimatedWait = 2;
          orderNotes = 'Submitted to Higgsfield Pro video-edit engine.';
        } else {
          generationFailedError = hfResult.reason || 'Video generation failed on Higgsfield.';
        }
      } else {
        // WaveSpeedAI with automatic 5-key rotation (WAVESPEED_API_KEY_1..5)
        finalPromptUsed = buildHiggsfieldPhotorealisticPrompt(userThemeOrPrompt, { vehicleType });
        const wsResult = await submitWaveSpeedGeneration({
          sourceMediaType: isVideoInput ? 'video' : 'image',
          mediaDataOrUrl: waveSpeedPayload,
          prompt: promptUsed,
          negativePrompt: negativePromptUsed,
          aspectRatio,
          vehicleType,
          referenceImage: referenceImagePayload,
          strength: requestedStrength,
          durationSec: optimalDurationSec,
        });

        if (wsResult.ok) {
          orderProvider = 'wavespeed';
          orderProviderJobId = wsResult.jobId;
          orderVideoUrl = wsResult.videoUrl;
          orderKeySlotUsed = wsResult.keySlotUsed;
          orderStatus = wsResult.videoUrl ? 'completed' : 'rendering';
          orderStageIndex = wsResult.videoUrl ? 3 : 2;
          orderEstimatedWait = 1;
          orderNotes = `Submitted to render cluster (${optimalDurationSec}s).`;
        } else if (firestoreCharged || sessionCharged) {
          generationFailedError =
            wsResult.reason ||
            'All WaveSpeed API keys failed or ran out of quota. Your credits have been refunded automatically.';
        } else if (isVideoInput && isHiggsfieldConfigured() && !publicVideoHttpsUrl) {
          orderNotes =
            'Set APP_URL to your public https:// domain so Higgsfield can fetch uploaded video clips.';
        }
      }
    } catch (err) {
      generationFailedError =
        err instanceof Error ? err.message : 'Unexpected error starting video generation.';
    }

    if (generationFailedError) {
      const refundedCredits = await refundChargeIfNeeded(generationFailedError);
      res.status(502).json({
        error: generationFailedError,
        refunded: true,
        credits: refundedCredits,
      });
      return;
    }

    const newOrder: VideoOrder = {
      id: orderId,
      sessionId: session.sessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: orderStatus,
      recipeId: matchedRecipe?.id,
      toolLabel: matchedRecipe?.toolLabel,
      lookId: effectiveLookId,
      strength: requestedStrength,
      referenceImageUrl: safeReferenceUrl,
      placeLabel: effectivePlaceLabel,
      sourceDurationSec,
      sourceResolution,
      presetId: orderPresetId,
      presetName: orderPresetName,
      aspectRatio,
      inputMediaType: isVideoInput ? 'video' : 'image',
      vehicleType,
      originalVideoUrl: isVideoInput ? safeMedia.url : undefined,
      originalImageUrl: isVideoInput ? orderPreviewImage : safeMedia.url,
      originalFileName,
      videoUrl: orderVideoUrl,
      promptUsed: finalPromptUsed,
      negativePromptUsed,
      provider: orderProvider,
      keySlotUsed: orderKeySlotUsed,
      providerJobId: orderProviderJobId,
      stageIndex: orderStageIndex,
      watermarkRequired,
      estimatedWaitMinutes: orderEstimatedWait,
      notes: orderNotes,
      firebaseUserId: verifiedFirebaseUser?.uid || null,
      creditCost: enforceFirestoreCredits || paywallActive ? creditCost : 0,
      creditTxId: firestoreCharged ? creditTxId : null,
    };

    createOrderRecord(newOrder);
    if (idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey)) {
      recordIdempotencyOrder(idempotencyKey, orderId);
    }

    const updatedSession = getOrCreateSession(session.sessionId);
    res.status(201).json({
      order: sanitizePublicOrder(newOrder),
      credits: enforceFirestoreCredits ? remainingCredits : updatedSession.credits,
    });
  });

  // Direct full-functional modal render endpoint wired to all 4 modal inputs & Higgsfield Pro API
  app.post('/api/render-bg', async (req: Request, res: Response) => {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Request origin rejected.' });
      return;
    }

    const sessionId = getHeaderSessionId(req);
    const session = getOrCreateSession(sessionId);
    setSessionCookie(req, res, session.sessionId);

    if (
      !enforceRateLimit(
        generateLimiter,
        `render-bg:${session.sessionId}:${getClientIp(req)}`,
        res,
        'Too many render requests.'
      )
    ) {
      return;
    }

    const paywallActive = isPaywallEnabled();
    const creditCost = VIDEO_CREDIT_COST;

    const authCheck = await resolveVerifiedFirebaseUser(req, paywallActive);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const verifiedFirebaseUser = authCheck.user;
    const enforceFirestoreCredits = Boolean(verifiedFirebaseUser && isFirebaseAdminConfigured());

    if (!enforceFirestoreCredits && paywallActive && session.credits < creditCost) {
      res.status(402).json({
        error: `Insufficient credits. Need ${creditCost} credits to generate a video.`,
        paywallRequired: true,
        requiredCredits: creditCost,
        credits: session.credits,
      });
      return;
    }

    const videoUrlRaw = String(req.body?.videoUrl || '').trim();
    const safeVideo = validateSafeMediaUrl(videoUrlRaw);
    if (!safeVideo.valid) {
      res.status(400).json({ error: safeVideo.error || 'Please upload a valid video clip.' });
      return;
    }

    const recipeIdRaw = String(req.body?.recipeId || req.body?.presetId || '').trim();
    const matchedRecipe = getRideFxRecipe(recipeIdRaw);
    if (!matchedRecipe) {
      res.status(400).json({ error: 'Selected scene preset does not exist.' });
      return;
    }

    const rawVehicle = String(req.body?.vehicleType || req.body?.vehicle || '').trim().toLowerCase();
    const vehicleType: VehicleType =
      rawVehicle === 'vehicle' || rawVehicle === 'car'
        ? 'car'
        : rawVehicle === 'bike' || rawVehicle === 'motorcycle'
        ? 'motorcycle'
        : matchedRecipe.defaultVehicle;

    const rawFraming = String(req.body?.aspect_ratio || req.body?.aspectRatio || '9:16').trim();
    const aspectRatio: AspectRatioOption = rawFraming === '16:9' ? '16:9' : '9:16';

    const requestedLookId = sanitizeOverlookLookId(req.body?.lookId);
    const requestedStrength = sanitizeStrength(
      req.body?.strength,
      matchedRecipe.defaultStrength
    );
    const requestedPlaceLabel = sanitizePlaceLabel(req.body?.placeLabel);
    const originalFileName = String(req.body?.fileName || 'raw_clip.mp4').slice(0, 120);

    let safeReferenceUrl: string | undefined;
    const referenceImageUrlRaw = String(req.body?.referenceImageUrl || '').trim();
    if (referenceImageUrlRaw) {
      const checkedRef = validateSafeMediaUrl(referenceImageUrlRaw);
      if (checkedRef.valid) {
        safeReferenceUrl = checkedRef.url;
      }
    }

    const publicVideoHttpsUrl = resolvePublicHttpsMediaUrl(safeVideo.url, req);
    if (!publicVideoHttpsUrl) {
      res.status(400).json({
        error:
          'Higgsfield requires a public https:// video URL. Configure BLOB_READ_WRITE_TOKEN, SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, or set APP_URL to your public https:// domain.',
      });
      return;
    }

    if (!isHiggsfieldConfigured()) {
      res.status(503).json({
        error:
          'HF_CREDENTIALS (KEY_ID:KEY_SECRET) is not configured on the server. Add HF_CREDENTIALS in environment variables to run live Higgsfield renders.',
      });
      return;
    }

    const effectiveLookId =
      matchedRecipe.id === 'one-overlook-four-looks'
        ? requestedLookId || 'sunset'
        : requestedLookId;

    const presetRefRelative =
      effectiveLookId && OVERLOOK_LOOK_PROMPTS[effectiveLookId]
        ? OVERLOOK_LOOK_PROMPTS[effectiveLookId].image
        : matchedRecipe.thumbnailImage;

    const publicRefImageHttpsUrl =
      resolvePublicHttpsMediaUrl(safeReferenceUrl, req) ||
      resolvePublicHttpsMediaUrl(presetRefRelative, req);

    const subjectLockInstruction = getSubjectLockInstruction(vehicleType);
    const selectedScenePrompt = [
      matchedRecipe.title,
      effectiveLookId ? OVERLOOK_LOOK_PROMPTS[effectiveLookId].promptClause : matchedRecipe.basePrompt,
      requestedPlaceLabel ? `Location atmosphere: ${requestedPlaceLabel}` : null,
    ]
      .filter(Boolean)
      .join('. ');

    const orderId = generateOrderId();
    const idempotencyKey = String(req.headers['x-idempotency-key'] || '').trim();
    const creditTxId = `rbg_${idempotencyKey && /^[a-zA-Z0-9_-]{8,100}$/.test(idempotencyKey) ? idempotencyKey : orderId}`;
    let remainingCredits = session.credits;
    let firestoreCharged = false;
    let sessionCharged = false;

    if (enforceFirestoreCredits && verifiedFirebaseUser) {
      let txResult;
      try {
        txResult = await deductUserCreditsAtomically({
          userId: verifiedFirebaseUser.uid,
          cost: creditCost,
          txId: creditTxId,
          orderId,
          reason: `Video render (${matchedRecipe.id})`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Credit verification failed.';
        res.status(503).json({ error: `Could not verify credit balance: ${msg}` });
        return;
      }

      if (!txResult.ok) {
        res.status(txResult.insufficient ? 402 : 400).json({
          error: txResult.error || 'Insufficient credits.',
          paywallRequired: txResult.insufficient,
          requiredCredits: creditCost,
          credits: txResult.credits,
        });
        return;
      }
      remainingCredits = txResult.credits;
      firestoreCharged = !txResult.deduplicated;
    } else if (paywallActive) {
      if (!consumeCredit(session.sessionId, creditCost)) {
        res.status(402).json({
          error: `Insufficient credits. Need ${creditCost} credits.`,
          paywallRequired: true,
          requiredCredits: creditCost,
          credits: session.credits,
        });
        return;
      }
      sessionCharged = true;
      remainingCredits = Math.max(0, session.credits - creditCost);
    }

    const refundChargeIfNeeded = async (reason: string): Promise<number> => {
      if (firestoreCharged && verifiedFirebaseUser) {
        firestoreCharged = false;
        const refunded = await refundUserCreditsAtomically({
          userId: verifiedFirebaseUser.uid,
          cost: creditCost,
          txId: creditTxId,
          orderId,
          reason,
        }).catch(() => ({ ok: false, refunded: false, credits: remainingCredits }));
        if (typeof refunded.credits === 'number') {
          remainingCredits = refunded.credits;
        }
      } else if (sessionCharged) {
        sessionCharged = false;
        refundCredit(session.sessionId, creditCost);
        remainingCredits = getOrCreateSession(session.sessionId).credits;
      }
      return remainingCredits;
    };

    let hfResult;
    try {
      hfResult = await submitHiggsfieldVideoEdit({
        inputVideoUrl: publicVideoHttpsUrl,
        backgroundReferenceImageUrl: publicRefImageHttpsUrl,
        themeOrPrompt: selectedScenePrompt,
        aspectRatio,
        vehicleType,
        subjectLockOverride: subjectLockInstruction,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Higgsfield video-edit submission error.';
      const refundedCredits = await refundChargeIfNeeded(errMsg);
      res.status(502).json({
        error: errMsg,
        refunded: true,
        credits: refundedCredits,
      });
      return;
    }

    if (!hfResult.ok) {
      const failMsg = hfResult.reason || 'Higgsfield video-edit submission failed.';
      const refundedCredits = await refundChargeIfNeeded(failMsg);
      res.status(502).json({
        error: failMsg,
        refunded: true,
        credits: refundedCredits,
        enhancedPrompt: hfResult.enhancedPrompt,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const newOrder: VideoOrder = {
      id: orderId,
      sessionId: session.sessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: hfResult.videoUrl ? 'completed' : 'rendering',
      recipeId: matchedRecipe.id,
      toolLabel: matchedRecipe.toolLabel,
      lookId: effectiveLookId,
      strength: requestedStrength,
      referenceImageUrl: safeReferenceUrl,
      placeLabel: requestedPlaceLabel,
      presetId: matchedRecipe.id,
      presetName: matchedRecipe.title,
      aspectRatio,
      inputMediaType: 'video',
      vehicleType,
      originalVideoUrl: safeVideo.url,
      originalImageUrl: matchedRecipe.thumbnailImage,
      originalFileName,
      videoUrl: hfResult.videoUrl,
      promptUsed: hfResult.enhancedPrompt,
      negativePromptUsed: matchedRecipe.negativePrompt,
      provider: 'higgsfield',
      keySlotUsed: null,
      providerJobId: hfResult.requestId,
      stageIndex: hfResult.videoUrl ? 3 : 2,
      watermarkRequired: paywallActive && session.activePlan !== 'pro',
      estimatedWaitMinutes: 2,
      notes: 'Submitted to Higgsfield Pro video-edit engine.',
      firebaseUserId: verifiedFirebaseUser?.uid || null,
      creditCost: enforceFirestoreCredits || paywallActive ? creditCost : 0,
      creditTxId: firestoreCharged ? creditTxId : null,
    };

    createOrderRecord(newOrder);
    const updatedSession = getOrCreateSession(session.sessionId);

    res.status(201).json({
      request_id: hfResult.requestId,
      orderId,
      status: newOrder.status,
      videoUrl: hfResult.videoUrl,
      provider: 'higgsfield',
      aspect_ratio: aspectRatio,
      prompt: hfResult.enhancedPrompt,
      credits: enforceFirestoreCredits ? remainingCredits : updatedSession.credits,
      paywallEnabled: paywallActive,
      order: sanitizePublicOrder(newOrder),
    });
  });

  // Poll Higgsfield request status every 3s for inline modal preview updates
  app.get('/api/render-bg/:requestId', async (req: Request, res: Response) => {
    if (
      !enforceRateLimit(
        pollLimiter,
        `render-bg-poll:${getClientIp(req)}`,
        res,
        'Polling too quickly.'
      )
    ) {
      return;
    }

    const requestId = String(req.params.requestId || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,140}$/.test(requestId)) {
      res.status(400).json({ error: 'Invalid request_id format.' });
      return;
    }

    const poll = await pollHiggsfieldRequestStatus(requestId);
    const matchingOrder = listOrders().find((o) => o.providerJobId === requestId);

    if (poll.status === 'completed' && poll.videoUrl && matchingOrder && matchingOrder.status !== 'completed') {
      updateOrderById(matchingOrder.id, {
        status: 'completed',
        videoUrl: poll.videoUrl,
        stageIndex: 3,
        notes: 'Render completed on Higgsfield Pro engine.',
      });
    } else if (poll.status === 'failed' && matchingOrder && matchingOrder.status !== 'failed') {
      const failCost = matchingOrder.creditCost ?? VIDEO_CREDIT_COST;
      const failNote = `Render failed (${poll.error || 'Higgsfield error'}). ${failCost} credits refunded automatically.`;
      if (matchingOrder.firebaseUserId && matchingOrder.creditTxId) {
        void refundUserCreditsAtomically({
          userId: matchingOrder.firebaseUserId,
          cost: failCost,
          txId: matchingOrder.creditTxId,
          orderId: matchingOrder.id,
          reason: failNote,
        });
      }
      if (isPaywallEnabled()) {
        failOrderAndRefundOnce(matchingOrder.id, failNote);
      } else {
        updateOrderById(matchingOrder.id, {
          status: 'failed',
          notes: `Render failed (${poll.error || 'Higgsfield error'}).`,
        });
      }
    }

    res.json({
      request_id: requestId,
      status: poll.status,
      rawStatus: poll.rawStatus,
      videoUrl: poll.videoUrl,
      error: poll.error,
      orderId: matchingOrder?.id || null,
    });
  });

  // Public customer order status lookup (sanitized fields, throttled polling & atomic failure refund)
  app.get('/api/orders/:id', async (req: Request, res: Response) => {
    if (
      !enforceRateLimit(
        pollLimiter,
        `poll:${getClientIp(req)}`,
        res,
        'Polling too quickly.'
      )
    ) {
      return;
    }

    const orderId = String(req.params.id || '').trim();
    const order = findOrderById(orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (
      order.status === 'rendering' &&
      order.provider === 'higgsfield' &&
      order.providerJobId
    ) {
      const hfPoll = await pollHiggsfieldRequestStatus(order.providerJobId);
      if (hfPoll.status === 'completed' && hfPoll.videoUrl) {
        const updated = updateOrderById(order.id, {
          status: 'completed',
          videoUrl: hfPoll.videoUrl,
          stageIndex: 3,
          notes: 'Render completed on Higgsfield Pro engine.',
        });
        res.json({ order: sanitizePublicOrder(updated || order) });
        return;
      }

      if (hfPoll.status === 'failed') {
        const failCost = order.creditCost ?? VIDEO_CREDIT_COST;
        const failNote = `Render failed (${hfPoll.error || 'Higgsfield error'}). ${failCost} credits refunded automatically.`;
        if (order.firebaseUserId && order.creditTxId) {
          void refundUserCreditsAtomically({
            userId: order.firebaseUserId,
            cost: failCost,
            txId: order.creditTxId,
            orderId: order.id,
            reason: failNote,
          });
        }
        const { order: failedOrder } = failOrderAndRefundOnce(order.id, failNote);
        res.json({ order: sanitizePublicOrder(failedOrder || order) });
        return;
      }
    }

    if (
      order.status === 'rendering' &&
      order.provider === 'wavespeed' &&
      order.providerJobId
    ) {
      const poll = await pollWaveSpeedResult(order.providerJobId, order.keySlotUsed);
      if (poll.status === 'completed' && poll.videoUrl) {
        const updated = updateOrderById(order.id, {
          status: 'completed',
          videoUrl: poll.videoUrl,
          stageIndex: 3,
          notes: 'Render completed on WaveSpeedAI cluster.',
        });
        res.json({ order: sanitizePublicOrder(updated || order) });
        return;
      }

      if (poll.status === 'failed') {
        const failCost = order.creditCost ?? VIDEO_CREDIT_COST;
        const failNote = `Render failed (${poll.error || 'provider error'}). ${failCost} credits refunded automatically.`;
        if (order.firebaseUserId && order.creditTxId) {
          void refundUserCreditsAtomically({
            userId: order.firebaseUserId,
            cost: failCost,
            txId: order.creditTxId,
            orderId: order.id,
            reason: failNote,
          });
        }
        const { order: failedOrder } = failOrderAndRefundOnce(order.id, failNote);
        res.json({ order: sanitizePublicOrder(failedOrder || order) });
        return;
      }
    }

    res.json({ order: sanitizePublicOrder(order) });
  });

  // Persistent customer order history scoped to userSessionId (sanitized)
  app.get('/api/my-orders', (req: Request, res: Response) => {
    const sessionId = getHeaderSessionId(req);
    if (!sessionId) {
      res.json({ orders: [] });
      return;
    }
    const orders = listOrders()
      .filter((o) => o.sessionId === sessionId)
      .map((o) => sanitizePublicOrder(o));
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
    if (
      !enforceRateLimit(
        adminAuthLimiter,
        `admin-setup:${getClientIp(req)}`,
        res,
        'Too many setup attempts.'
      )
    ) {
      return;
    }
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
    if (
      !enforceRateLimit(
        adminAuthLimiter,
        `admin-login:${getClientIp(req)}`,
        res,
        'Too many login attempts.'
      )
    ) {
      return;
    }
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
        if (!verifyVideoMagicBytes(req.file.path)) {
          safeUnlink(req.file.path);
          res.status(400).json({ error: 'Uploaded file is not a valid MP4/WebM/MOV video.' });
          return;
        }
        finalVideoUrl = `/api/media/videos/${req.file.filename}`;
      } else if (rawVideoUrl) {
        const checked = validateExternalHttpsUrl(rawVideoUrl, { allowHttp: false });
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

  // Crash-safe Multer & API error handler (never leaks stack traces to clients)
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      if (err?.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Uploaded file exceeds the maximum allowed size.' });
        return;
      }
      if (err?.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500
        ? err.status
        : 400;
      res.status(status).json({
        error: status < 500 && err?.message ? String(err.message).slice(0, 180) : 'Request failed.',
      });
      return;
    }
    next(err);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    // In middleware mode Vite would otherwise host HMR on its own port (24678),
    // which the preview proxy doesn't expose, so the browser's @vite/client
    // WebSocket closes before opening. Hosting it on the app's HTTP server
    // keeps the HMR socket on the same origin the page is served from.
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server: httpServer } },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NextWallStreet server listening on http://localhost:${PORT}`);
  });
}

// Process-level crash guards so transient async rejections never bring down the server
process.on('unhandledRejection', (reason) => {
  console.error('[NextWallStreet] Unhandled promise rejection:', reason instanceof Error ? reason.message : 'unknown');
});

process.on('uncaughtException', (err) => {
  console.error('[NextWallStreet] Uncaught exception:', err.message);
});

startServer().catch((err) => {
  console.error('Failed to start NextWallStreet server:', err);
  process.exit(1);
});
