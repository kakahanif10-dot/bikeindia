import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function readRawFirebaseConfig(): string {
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const fromVite = viteEnv?.NEXT_PUBLIC_FIREBASE_CONFIG;
    if (typeof fromVite === 'string' && fromVite.trim()) {
      return fromVite.trim();
    }
  } catch {
    // Ignore outside Vite/browser environments
  }

  try {
    if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_FIREBASE_CONFIG) {
      return process.env.NEXT_PUBLIC_FIREBASE_CONFIG.trim();
    }
  } catch {
    // Ignore when process is unavailable
  }

  return '';
}

function parseFirebaseConfig(): FirebaseOptions | null {
  const raw = readRawFirebaseConfig();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseOptions>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.apiKey !== 'string' ||
      !parsed.apiKey.trim() ||
      typeof parsed.authDomain !== 'string' ||
      !parsed.authDomain.trim() ||
      typeof parsed.projectId !== 'string' ||
      !parsed.projectId.trim()
    ) {
      return null;
    }

    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain.trim(),
      projectId: parsed.projectId.trim(),
      ...(typeof parsed.messagingSenderId === 'string'
        ? { messagingSenderId: parsed.messagingSenderId.trim() }
        : {}),
      ...(typeof parsed.appId === 'string' ? { appId: parsed.appId.trim() } : {}),
      ...(typeof parsed.measurementId === 'string'
        ? { measurementId: parsed.measurementId.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

const firebaseConfig = parseFirebaseConfig();

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (firebaseConfig) {
  try {
    appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  } catch {
    appInstance = null;
    authInstance = null;
    dbInstance = null;
  }
}

export const app = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const isFirebaseConfigured = Boolean(appInstance && authInstance && dbInstance);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;

export async function testFirestoreConnection(): Promise<void> {
  if (!db || connectionChecked || typeof window === 'undefined') return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('client is offline')) {
      console.error('Please check your Firebase configuration (client appears offline).');
    }
  }
}
