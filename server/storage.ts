import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PlanId, VideoOrder } from '../src/types';
import { CAR_PRESETS, DEMO_VIDEOS, GENERATED_MEDIA, buildFinalPrompt } from '../src/data/presets';

export interface UserSessionRecord {
  sessionId: string;
  customerEmail: string | null;
  credits: number;
  activePlan: PlanId | null;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  adminPasswordHash: string | null;
  sessions: Record<string, UserSessionRecord>;
  orders: VideoOrder[];
  processedWebhookIds: string[];
  idempotencyOrderMap: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'studio-db.json');

export const UPLOADS_PHOTOS_DIR = path.join(DATA_DIR, 'uploads', 'photos');
export const UPLOADS_VIDEOS_DIR = path.join(DATA_DIR, 'uploads', 'videos');

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_PHOTOS_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_VIDEOS_DIR, { recursive: true });
}

function createInitialSeed(): DatabaseSchema {
  const now = Date.now();
  const monaco = CAR_PRESETS.find((p) => p.id === 'monaco-f1-marina') || CAR_PRESETS[0];
  const route66 = CAR_PRESETS.find((p) => p.id === 'harley-route66') || CAR_PRESETS[0];
  const soaFog = CAR_PRESETS.find((p) => p.id === 'soa-coastal-fog') || CAR_PRESETS[0];

  const monacoPrompt = buildFinalPrompt(monaco.id, '9:16', 'car');
  const route66Prompt = buildFinalPrompt(route66.id, '9:16', 'motorcycle');
  const soaPrompt = buildFinalPrompt(soaFog.id, '9:16', 'motorcycle');

  const seedOrders: VideoOrder[] = [
    {
      id: 'NWS-8492A',
      sessionId: 'seed-dealer-us',
      createdAt: new Date(now - 1000 * 60 * 14).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 12).toISOString(),
      status: 'queued_manual',
      presetId: monaco.id,
      presetName: monaco.title,
      aspectRatio: '9:16',
      inputMediaType: 'video',
      vehicleType: 'car',
      originalVideoUrl: DEMO_VIDEOS.beforeCabriolet,
      originalImageUrl: GENERATED_MEDIA.monacoF1,
      originalFileName: 'bmw_430i_cabriolet_street.mp4',
      videoUrl: null,
      promptUsed: monacoPrompt.prompt,
      negativePromptUsed: monacoPrompt.negative_prompt,
      provider: 'queue_manual',
      keySlotUsed: null,
      providerJobId: null,
      stageIndex: 1,
      watermarkRequired: true,
      estimatedWaitMinutes: 12,
      notes: 'Enthusiast tier ($19) — V2V clip swap awaiting render.',
    },
    {
      id: 'NWS-7301C',
      sessionId: 'seed-rider-us',
      createdAt: new Date(now - 1000 * 60 * 38).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 32).toISOString(),
      status: 'rendering',
      presetId: route66.id,
      presetName: route66.title,
      aspectRatio: '9:16',
      inputMediaType: 'video',
      vehicleType: 'motorcycle',
      originalVideoUrl: DEMO_VIDEOS.beforeHarley,
      originalImageUrl: GENERATED_MEDIA.madmaxCitadel,
      originalFileName: 'harley_glide_night_cruise.mp4',
      videoUrl: null,
      promptUsed: route66Prompt.prompt,
      negativePromptUsed: route66Prompt.negative_prompt,
      provider: 'wavespeed',
      keySlotUsed: 1,
      providerJobId: 'ws_v2v_demo_7301',
      stageIndex: 2,
      watermarkRequired: false,
      estimatedWaitMinutes: 2,
      notes: 'Pro tier ($69) — watermark-free motorcycle export enabled.',
    },
    {
      id: 'NWS-6158R',
      sessionId: 'seed-biker-au',
      createdAt: new Date(now - 1000 * 60 * 120).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 108).toISOString(),
      status: 'queued_manual',
      presetId: soaFog.id,
      presetName: soaFog.title,
      aspectRatio: '9:16',
      inputMediaType: 'video',
      vehicleType: 'motorcycle',
      originalVideoUrl: DEMO_VIDEOS.beforeHarley,
      originalImageUrl: GENERATED_MEDIA.arcticIce,
      originalFileName: 'cruiser_highway_roll.mp4',
      videoUrl: null,
      promptUsed: soaPrompt.prompt,
      negativePromptUsed: soaPrompt.negative_prompt,
      provider: 'queue_manual',
      keySlotUsed: null,
      providerJobId: null,
      stageIndex: 1,
      watermarkRequired: true,
      estimatedWaitMinutes: 10,
      notes: 'Queued during peak load — upload final MP4 via /admin override.',
    },
  ];

  return {
    adminPasswordHash: null,
    sessions: {},
    orders: seedOrders,
    processedWebhookIds: [],
    idempotencyOrderMap: {},
  };
}

let dbCache: DatabaseSchema | null = null;

export function loadDatabase(): DatabaseSchema {
  ensureDirectories();
  if (dbCache) return dbCache;

  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      dbCache = {
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        sessions: parsed.sessions ?? {},
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        processedWebhookIds: Array.isArray(parsed.processedWebhookIds)
          ? parsed.processedWebhookIds
          : [],
        idempotencyOrderMap: parsed.idempotencyOrderMap ?? {},
      };
      return dbCache;
    } catch {
      // Preserve corrupted DB snapshot for inspection before re-seeding cleanly
      try {
        const backupPath = `${DB_PATH}.corrupt-${Date.now()}`;
        fs.copyFileSync(DB_PATH, backupPath);
      } catch {
        // Ignore backup failure
      }
    }
  }

  dbCache = createInitialSeed();
  saveDatabase(dbCache);
  return dbCache;
}

export function saveDatabase(db: DatabaseSchema): void {
  ensureDirectories();
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  dbCache = db;
}

export function getOrCreateSession(sessionId?: string | null): UserSessionRecord {
  const db = loadDatabase();
  const candidate = (sessionId || '').trim();
  const validFormat = /^[a-zA-Z0-9_-]{8,80}$/.test(candidate);
  if (validFormat && db.sessions[candidate]) {
    return db.sessions[candidate];
  }

  const id = validFormat ? candidate : `nws_${crypto.randomUUID().replace(/-/g, '')}`;
  const nowIso = new Date().toISOString();
  const record: UserSessionRecord = {
    sessionId: id,
    customerEmail: null,
    credits: 0,
    activePlan: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.sessions[id] = record;
  saveDatabase(db);
  return record;
}

export function findSessionByEmail(email: string): UserSessionRecord | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const db = loadDatabase();
  const matches = Object.values(db.sessions)
    .filter((s) => (s.customerEmail || '').toLowerCase() === normalized)
    .sort((a, b) => b.credits - a.credits);
  return matches[0] || null;
}

export function bindEmailToSession(sessionId: string, email: string): UserSessionRecord {
  const db = loadDatabase();
  const normalized = email.trim().toLowerCase();
  // If an existing funded session belongs to this email, return it so paid credits survive refresh/device changes
  const existingByEmail = findSessionByEmail(normalized);
  if (existingByEmail && existingByEmail.sessionId !== sessionId && existingByEmail.credits > 0) {
    return existingByEmail;
  }

  const session = getOrCreateSession(sessionId);
  session.customerEmail = normalized;
  session.updatedAt = new Date().toISOString();
  db.sessions[session.sessionId] = session;
  saveDatabase(db);
  return session;
}

export function addCreditsToSession(
  sessionId: string,
  creditsToAdd: number,
  plan: PlanId,
  webhookEventId?: string,
  customerEmail?: string | null
): { session: UserSessionRecord; deduplicated: boolean } {
  const db = loadDatabase();
  if (webhookEventId && db.processedWebhookIds.includes(webhookEventId)) {
    const existing = getOrCreateSession(sessionId);
    return { session: existing, deduplicated: true };
  }

  const normalizedEmail = customerEmail ? customerEmail.trim().toLowerCase() : null;
  const resolvedId =
    sessionId ||
    (normalizedEmail ? findSessionByEmail(normalizedEmail)?.sessionId : '') ||
    `nws_${crypto.randomUUID().replace(/-/g, '')}`;

  const session = db.sessions[resolvedId] ?? {
    sessionId: resolvedId,
    customerEmail: normalizedEmail,
    credits: 0,
    activePlan: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (normalizedEmail && !session.customerEmail) {
    session.customerEmail = normalizedEmail;
  }

  session.credits += Math.max(0, Math.floor(creditsToAdd));
  session.activePlan = plan;
  session.updatedAt = new Date().toISOString();
  db.sessions[resolvedId] = session;

  if (webhookEventId) {
    db.processedWebhookIds.push(webhookEventId);
    if (db.processedWebhookIds.length > 500) {
      db.processedWebhookIds = db.processedWebhookIds.slice(-500);
    }
  }

  saveDatabase(db);
  return { session, deduplicated: false };
}

export function consumeCredit(sessionId: string, amount = 1): boolean {
  const safeAmount = Math.max(1, Math.floor(amount));
  const db = loadDatabase();
  const session = db.sessions[sessionId];
  if (!session || session.credits < safeAmount) {
    return false;
  }
  session.credits -= safeAmount;
  session.updatedAt = new Date().toISOString();
  db.sessions[sessionId] = session;
  saveDatabase(db);
  return true;
}

export function refundCredit(sessionId: string, amount = 1): boolean {
  const safeAmount = Math.max(0, Math.floor(amount));
  if (safeAmount === 0) return false;
  const db = loadDatabase();
  const session = db.sessions[sessionId];
  if (!session) {
    return false;
  }
  session.credits += safeAmount;
  session.updatedAt = new Date().toISOString();
  db.sessions[sessionId] = session;
  saveDatabase(db);
  return true;
}

/**
 * Atomically transitions a 'rendering' order to 'failed' and refunds 1 credit exactly once.
 * Impossible to double-refund under concurrent polling requests.
 */
export function failOrderAndRefundOnce(
  orderId: string,
  reason: string
): { order: VideoOrder | null; refunded: boolean } {
  const db = loadDatabase();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { order: null, refunded: false };

  const current = db.orders[idx];
  if (current.status !== 'rendering') {
    return { order: current, refunded: false };
  }

  const nowIso = new Date().toISOString();
  const updated: VideoOrder = {
    ...current,
    status: 'failed',
    updatedAt: nowIso,
    notes: reason,
  };
  db.orders[idx] = updated;

  const session = db.sessions[current.sessionId];
  const refundAmount =
    typeof current.creditCost === 'number' && current.creditCost > 0
      ? Math.floor(current.creditCost)
      : 1;
  let refunded = false;
  if (session) {
    session.credits += refundAmount;
    session.updatedAt = nowIso;
    db.sessions[current.sessionId] = session;
    refunded = true;
  }

  saveDatabase(db);
  return { order: updated, refunded };
}

export function getOrderIdByIdempotencyKey(key: string): string | null {
  const db = loadDatabase();
  return db.idempotencyOrderMap[key] || null;
}

export function recordIdempotencyOrder(key: string, orderId: string): void {
  const db = loadDatabase();
  db.idempotencyOrderMap[key] = orderId;
  const keys = Object.keys(db.idempotencyOrderMap);
  if (keys.length > 500) {
    for (const stale of keys.slice(0, keys.length - 500)) {
      delete db.idempotencyOrderMap[stale];
    }
  }
  saveDatabase(db);
}

export function createOrderRecord(order: VideoOrder): VideoOrder {
  const db = loadDatabase();
  db.orders.unshift(order);
  saveDatabase(db);
  return order;
}

export function listOrders(): VideoOrder[] {
  const db = loadDatabase();
  return [...db.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function findOrderById(orderId: string): VideoOrder | undefined {
  const db = loadDatabase();
  return db.orders.find((o) => o.id === orderId);
}

export function updateOrderById(
  orderId: string,
  patch: Partial<VideoOrder>
): VideoOrder | null {
  const db = loadDatabase();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return null;
  const updated: VideoOrder = {
    ...db.orders[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  db.orders[idx] = updated;
  saveDatabase(db);
  return updated;
}

export function getAdminPasswordHash(): string | null {
  return loadDatabase().adminPasswordHash;
}

export function setAdminPasswordHash(hash: string): void {
  const db = loadDatabase();
  db.adminPasswordHash = hash;
  saveDatabase(db);
}

export function generateOrderId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const suffix = chars[Math.floor(Math.random() * chars.length)];
  return `NWS-${num}${suffix}`;
}
