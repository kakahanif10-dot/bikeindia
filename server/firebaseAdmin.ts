import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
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

function getAdminAuth() {
  getAdminDb();
  return getAuth(cachedApp!);
}

/**
 * Cryptographically verifies a Firebase Auth ID token sent by the client.
 * Returns null if invalid, expired, or Firebase Admin is not configured.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email?: string | null } | null> {
  const token = (idToken || '').trim();
  if (!token || !isFirebaseAdminConfigured()) return null;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    if (!decoded?.uid) return null;
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
    };
  } catch {
    return null;
  }
}

export async function getFirestoreUserCredits(userId: string): Promise<number | null> {
  const uid = (userId || '').trim();
  if (!uid || !isFirebaseAdminConfigured()) return null;
  const db = getAdminDb();
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) return 0;
  const raw = snap.data()?.credits;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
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
      tx.set(
        userRef,
        {
          credits: FieldValue.increment(params.credits),
          updatedAt: nowIso,
        },
        { merge: true }
      );
      const prev =
        typeof userSnap.data()?.credits === 'number' ? (userSnap.data()!.credits as number) : 0;
      tx.set(paymentRef, {
        paymentId: safePaymentId,
        userId: targetUserId,
        email: normalizedEmail || String(userSnap.data()?.email || ''),
        credits: params.credits,
        creditsAdded: params.credits,
        productKey: params.productKey,
        planId: params.planId,
        amountCents: params.amountCents ?? null,
        processedAt: nowIso,
      });
      return { deduplicated: false, credits: prev + params.credits };
    }

    // Create minimal user profile doc safely if payment arrives before first profile write
    tx.set(
      userRef,
      {
        uid: targetUserId,
        name: normalizedEmail ? normalizedEmail.split('@')[0].slice(0, 40) : 'Rider',
        email: normalizedEmail,
        avatarId: '8-ball',
        credits: FieldValue.increment(params.credits),
        videoHistory: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso,
      },
      { merge: true }
    );
    tx.set(paymentRef, {
      paymentId: safePaymentId,
      userId: targetUserId,
      email: normalizedEmail,
      credits: params.credits,
      creditsAdded: params.credits,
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

export interface CreditDeductionResult {
  ok: boolean;
  insufficient: boolean;
  credits: number;
  txId: string;
  deduplicated: boolean;
  error?: string;
}

/**
 * Atomically verifies `users/{userId}.credits >= cost` and deducts `cost`
 * inside a Firestore transaction. Writes a `credit_ledger/{txId}` entry so
 * retries are idempotent and refunds can never double-credit.
 */
export async function deductUserCreditsAtomically(params: {
  userId: string;
  cost: number;
  txId: string;
  orderId?: string | null;
  reason: string;
}): Promise<CreditDeductionResult> {
  const uid = (params.userId || '').trim();
  const safeCost = Math.max(1, Math.floor(params.cost));
  const safeTxId = params.txId.trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 128);

  if (!uid || !safeTxId) {
    return {
      ok: false,
      insufficient: false,
      credits: 0,
      txId: safeTxId,
      deduplicated: false,
      error: 'Missing userId or transaction id.',
    };
  }

  const db = getAdminDb();
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('credit_ledger').doc(safeTxId);
  const nowIso = new Date().toISOString();

  return db.runTransaction(async (tx) => {
    const existingLedger = await tx.get(ledgerRef);
    const userSnap = await tx.get(userRef);
    const currentCredits =
      userSnap.exists && typeof userSnap.data()?.credits === 'number' && Number.isFinite(userSnap.data()!.credits)
        ? Math.max(0, Math.floor(userSnap.data()!.credits as number))
        : 0;

    if (existingLedger.exists) {
      return {
        ok: true,
        insufficient: false,
        credits: currentCredits,
        txId: safeTxId,
        deduplicated: true,
      };
    }

    if (!userSnap.exists || currentCredits < safeCost) {
      return {
        ok: false,
        insufficient: true,
        credits: currentCredits,
        txId: safeTxId,
        deduplicated: false,
        error: `Insufficient credits. Need ${safeCost} credits, balance is ${currentCredits}.`,
      };
    }

    tx.update(userRef, {
      credits: FieldValue.increment(-safeCost),
      updatedAt: nowIso,
    });

    tx.set(ledgerRef, {
      txId: safeTxId,
      userId: uid,
      orderId: params.orderId || null,
      type: 'deduct',
      amount: safeCost,
      refunded: false,
      reason: params.reason.slice(0, 200),
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    return {
      ok: true,
      insufficient: false,
      credits: currentCredits - safeCost,
      txId: safeTxId,
      deduplicated: false,
    };
  });
}

/**
 * Atomically and idempotently refunds a previously deducted generation charge
 * inside a Firestore transaction. Impossible to double-refund under concurrency.
 */
export async function refundUserCreditsAtomically(params: {
  userId: string;
  cost: number;
  txId: string;
  orderId?: string | null;
  reason: string;
}): Promise<{ ok: boolean; refunded: boolean; credits?: number }> {
  const uid = (params.userId || '').trim();
  const safeCost = Math.max(1, Math.floor(params.cost));
  const safeTxId = params.txId.trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 128);

  if (!uid || !safeTxId || !isFirebaseAdminConfigured()) {
    return { ok: false, refunded: false };
  }

  const db = getAdminDb();
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('credit_ledger').doc(safeTxId);
  const nowIso = new Date().toISOString();

  return db.runTransaction(async (tx) => {
    const ledgerSnap = await tx.get(ledgerRef);
    const userSnap = await tx.get(userRef);
    const currentCredits =
      userSnap.exists && typeof userSnap.data()?.credits === 'number' && Number.isFinite(userSnap.data()!.credits)
        ? Math.max(0, Math.floor(userSnap.data()!.credits as number))
        : 0;

    if (!ledgerSnap.exists) {
      return { ok: false, refunded: false, credits: currentCredits };
    }

    const ledgerData = ledgerSnap.data() || {};
    if (ledgerData.refunded === true || ledgerData.userId !== uid) {
      return { ok: true, refunded: false, credits: currentCredits };
    }

    const refundAmount =
      typeof ledgerData.amount === 'number' && ledgerData.amount > 0
        ? Math.floor(ledgerData.amount)
        : safeCost;

    if (userSnap.exists) {
      tx.update(userRef, {
        credits: FieldValue.increment(refundAmount),
        updatedAt: nowIso,
      });
    }

    tx.update(ledgerRef, {
      refunded: true,
      refundReason: params.reason.slice(0, 200),
      refundedAt: nowIso,
      updatedAt: nowIso,
      ...(params.orderId ? { orderId: params.orderId } : {}),
    });

    return {
      ok: true,
      refunded: true,
      credits: currentCredits + refundAmount,
    };
  });
}
