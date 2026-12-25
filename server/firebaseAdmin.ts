import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { PlanId } from '../src/types';

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

function getAdminProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
}

export function isFirebaseAdminConfigured(): boolean {
  return getAdminProjectId().length > 0;
}

/**
 * Lazily initializes Firebase Admin SDK using Application Default Credentials.
 * Never embeds or requests service account private key JSON files in code.
 */
function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb;

  const projectId = getAdminProjectId();
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID / NEXT_PUBLIC_FIREBASE_PROJECT_ID is not set.');
  }

  cachedApp = getApps().length ? getApp() : initializeApp({ projectId });
  cachedDb = getFirestore(cachedApp);
  return cachedDb;
}

export interface AtomicCreditResult {
  ok: boolean;
  deduplicated: boolean;
  userId: string;
  credits?: number;
  error?: string;
}

/**
 * Atomically increments `users/{userId}.credits` in Firestore inside a transaction
 * and records `whop_payments/{paymentId}` to guarantee strict idempotency.
 */
export async function applyWhopCreditsAtomically(params: {
  paymentId: string;
  userId?: string | null;
  email?: string | null;
  credits: number;
  productKey: string;
  planId: PlanId;
  amountCents?: number;
}): Promise<AtomicCreditResult> {
  const safePaymentId = params.paymentId.trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 128);
  if (!safePaymentId) {
    return { ok: false, deduplicated: false, userId: '', error: 'Missing payment_id.' };
  }

  const db = getAdminDb();
  const normalizedEmail = (params.email || '').trim().toLowerCase();
  let targetUserId = (params.userId || '').trim();

  // If Whop did not echo metadata.userId, resolve user document by buyer email
  if (!targetUserId && normalizedEmail) {
    const snap = await db
      .collection('users')
      .where('email', '==', normalizedEmail)
      .limit(1)
      .get();
    if (!snap.empty) {
      targetUserId = snap.docs[0].id;
    }
  }

  if (!targetUserId) {
    return {
      ok: false,
      deduplicated: false,
      userId: '',
      error: 'Could not match Whop payment to any Firebase userId or email.',
    };
  }

  const paymentRef = db.collection('whop_payments').doc(safePaymentId);
  const userRef = db.collection('users').doc(targetUserId);
  const nowIso = new Date().toISOString();

  const txResult = await db.runTransaction(async (tx) => {
    const existingPayment = await tx.get(paymentRef);
    if (existingPayment.exists) {
      const existingUser = await tx.get(userRef);
      const currentCredits =
        existingUser.exists && typeof existingUser.data()?.credits === 'number'
          ? (existingUser.data()!.credits as number)
          : undefined;
      return { deduplicated: true, credits: currentCredits };
    }

    const userSnap = await tx.get(userRef);
    if (userSnap.exists) {
      tx.update(userRef, {
        credits: FieldValue.increment(params.credits),
        updatedAt: nowIso,
      });
      const prev =
        typeof userSnap.data()?.credits === 'number' ? (userSnap.data()!.credits as number) : 0;
      tx.set(paymentRef, {
        paymentId: safePaymentId,
        userId: targetUserId,
        email: normalizedEmail || String(userSnap.data()?.email || ''),
        credits: params.credits,
        productKey: params.productKey,
        planId: params.planId,
        amountCents: params.amountCents ?? null,
        processedAt: nowIso,
      });
      return { deduplicated: false, credits: prev + params.credits };
    }

    // Create minimal user profile doc safely if payment arrives before first profile write
    tx.set(userRef, {
      uid: targetUserId,
      name: normalizedEmail ? normalizedEmail.split('@')[0].slice(0, 40) : 'Rider',
      email: normalizedEmail,
      avatarId: '8-ball',
      credits: params.credits,
      videoHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    });
    tx.set(paymentRef, {
      paymentId: safePaymentId,
      userId: targetUserId,
      email: normalizedEmail,
      credits: params.credits,
      productKey: params.productKey,
      planId: params.planId,
      amountCents: params.amountCents ?? null,
      processedAt: nowIso,
    });
    return { deduplicated: false, credits: params.credits };
  });

  return {
    ok: true,
    deduplicated: txResult.deduplicated,
    userId: targetUserId,
    credits: txResult.credits,
  };
}
