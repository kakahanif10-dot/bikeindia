import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { DEFAULT_AVATAR_ID, POOL_AVATARS } from '../src/components/PoolAvatar';
import { db, handleFirestoreError, OperationType } from './firebase';

export const MAX_VIDEO_HISTORY_ITEMS = 50;

export interface VideoHistoryEntry {
  orderId: string;
  videoUrl: string;
  presetId: string;
  title: string;
  createdAt: string;
}

export interface UserFirestoreProfile {
  uid: string;
  name: string;
  email: string;
  avatarId: string;
  credits: number;
  videoHistory: VideoHistoryEntry[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

function pickAutoAvatarId(seed: string): string {
  if (!POOL_AVATARS.length) return DEFAULT_AVATAR_ID;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return POOL_AVATARS[hash % POOL_AVATARS.length]?.id || DEFAULT_AVATAR_ID;
}

function sanitizeAvatarId(avatarId: string | undefined, fallbackSeed = ''): string {
  if (typeof avatarId === 'string' && POOL_AVATARS.some((a) => a.id === avatarId)) {
    return avatarId;
  }
  return fallbackSeed ? pickAutoAvatarId(fallbackSeed) : DEFAULT_AVATAR_ID;
}

function deriveAutoName(user: User): string {
  if (user.displayName && user.displayName.trim()) {
    return user.displayName.trim().slice(0, 40);
  }
  if (user.email && user.email.trim()) {
    const prefix = user.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (prefix) return prefix.slice(0, 40);
  }
  if (user.phoneNumber && user.phoneNumber.trim()) {
    const digits = user.phoneNumber.replace(/\D/g, '');
    return digits.length >= 4 ? `Rider ${digits.slice(-4)}` : user.phoneNumber.slice(0, 40);
  }
  return 'Rider';
}

function sanitizeVideoUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeHistoryList(raw: unknown): VideoHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: VideoHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<VideoHistoryEntry>;
    const safeUrl =
      typeof candidate.videoUrl === 'string' ? sanitizeVideoUrl(candidate.videoUrl) : null;
    if (!safeUrl || typeof candidate.orderId !== 'string' || !candidate.orderId.trim()) {
      continue;
    }
    cleaned.push({
      orderId: candidate.orderId.trim().slice(0, 64),
      videoUrl: safeUrl,
      presetId:
        typeof candidate.presetId === 'string' ? candidate.presetId.trim().slice(0, 80) : '',
      title:
        typeof candidate.title === 'string' ? candidate.title.trim().slice(0, 120) : 'RideFX Video',
      createdAt:
        typeof candidate.createdAt === 'string' && candidate.createdAt.trim()
          ? candidate.createdAt.trim().slice(0, 40)
          : new Date().toISOString(),
    });
    if (cleaned.length >= MAX_VIDEO_HISTORY_ITEMS) break;
  }
  return cleaned;
}

/**
 * Ensures `users/{uid}` exists in Firestore on login/signup and returns the hydrated profile.
 * Auto-assigns display name and one of the 15 glossy pool avatars deterministically.
 * Never grants credits client-side: new accounts always start at `credits: 0`.
 */
export async function ensureUserProfile(
  user: User,
  overrides?: { name?: string; avatarId?: string }
): Promise<UserFirestoreProfile> {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const nowIso = new Date().toISOString();

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const autoName = (overrides?.name?.trim() || deriveAutoName(user)).slice(0, 40);
  const contactIdentity = (user.email || user.phoneNumber || '').trim().toLowerCase().slice(0, 100);

  if (!existingSnap.exists()) {
    const newProfile: UserFirestoreProfile = {
      uid: user.uid,
      name: autoName || 'Rider',
      email: contactIdentity,
      avatarId: sanitizeAvatarId(overrides?.avatarId, user.uid),
      credits: 0,
      videoHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    };

    try {
      await setDoc(userRef, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    return newProfile;
  }

  const data = existingSnap.data() as Partial<UserFirestoreProfile>;
  const resolvedName = (overrides?.name?.trim() || data.name || autoName || 'Rider').slice(0, 40);
  const resolvedAvatarId = sanitizeAvatarId(overrides?.avatarId || data.avatarId, user.uid);
  const resolvedCredits =
    typeof data.credits === 'number' && Number.isFinite(data.credits) && data.credits >= 0
      ? Math.floor(data.credits)
      : 0;
  const resolvedHistory = sanitizeHistoryList(data.videoHistory);

  try {
    await updateDoc(userRef, {
      name: resolvedName,
      avatarId: resolvedAvatarId,
      email: contactIdentity || data.email || '',
      lastLoginAt: nowIso,
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return {
    uid: user.uid,
    name: resolvedName,
    email: (contactIdentity || data.email || '').slice(0, 100),
    avatarId: resolvedAvatarId,
    credits: resolvedCredits,
    videoHistory: resolvedHistory,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : nowIso,
    updatedAt: nowIso,
    lastLoginAt: nowIso,
  };
}

/**
 * Updates editable display profile fields (`name`, `avatarId`) in `users/{uid}`
 * without touching `credits` or immutable ownership metadata.
 */
export async function updateUserProfileFields(
  uid: string,
  fields: { name?: string; avatarId?: string }
): Promise<void> {
  if (!db) return;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const payload: Record<string, string> = {
    updatedAt: new Date().toISOString(),
  };
  if (typeof fields.name === 'string' && fields.name.trim()) {
    payload.name = fields.name.trim().slice(0, 40);
  }
  if (typeof fields.avatarId === 'string') {
    payload.avatarId = sanitizeAvatarId(fields.avatarId);
  }

  try {
    await updateDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

/**
 * Prepends a generated video URL record into `users/{uid}.videoHistory`,
 * strictly bounded to the latest 50 items to stay well within Firestore document limits.
 */
export async function appendVideoHistoryEntry(
  uid: string,
  entry: VideoHistoryEntry
): Promise<VideoHistoryEntry[]> {
  if (!db) return [];
  const safeUrl = sanitizeVideoUrl(entry.videoUrl);
  if (!safeUrl || !entry.orderId.trim()) return [];

  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let currentList: VideoHistoryEntry[] = [];
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      currentList = sanitizeHistoryList(snap.data()?.videoHistory);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const normalizedEntry: VideoHistoryEntry = {
    orderId: entry.orderId.trim().slice(0, 64),
    videoUrl: safeUrl,
    presetId: entry.presetId.trim().slice(0, 80),
    title: entry.title.trim().slice(0, 120) || 'RideFX Video',
    createdAt: entry.createdAt.trim().slice(0, 40) || new Date().toISOString(),
  };

  const nextList = [
    normalizedEntry,
    ...currentList.filter((item) => item.orderId !== normalizedEntry.orderId),
  ].slice(0, MAX_VIDEO_HISTORY_ITEMS);

  try {
    await updateDoc(userRef, {
      videoHistory: nextList,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return nextList;
}

/**
 * Fetches the latest credit quota directly from `users/{uid}` in Firestore
 * (e.g. after returning from Whop checkout with `?payment=success`).
 */
export async function fetchUserCredits(uid: string): Promise<number | null> {
  if (!db || !uid) return null;
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const rawCredits = snap.data()?.credits;
    return typeof rawCredits === 'number' && Number.isFinite(rawCredits) && rawCredits >= 0
      ? Math.floor(rawCredits)
      : 0;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}
