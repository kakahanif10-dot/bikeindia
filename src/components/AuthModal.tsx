import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Check, Loader2, Lock, LogOut, Mail, User, X, Zap } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../../lib/firebase';
import {
  ensureUserProfile,
  updateUserProfileFields,
  type UserFirestoreProfile,
} from '../../lib/userStore';
import { DEFAULT_AVATAR_ID, POOL_AVATARS, PoolAvatar, getPoolAvatar } from './PoolAvatar';

export interface LocalUserProfile {
  uid?: string;
  name: string;
  email: string;
  avatarId: string;
  signedInAt: string;
}

const LOCAL_AUTH_KEY = 'nws_local_account_v1';

export function readLocalAccount(): LocalUserProfile | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalUserProfile>;
    if (!parsed?.email || typeof parsed.email !== 'string') return null;
    return {
      uid: typeof parsed.uid === 'string' ? parsed.uid : undefined,
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : parsed.email.split('@')[0] || 'Rider',
      email: parsed.email.trim(),
      avatarId:
        typeof parsed.avatarId === 'string' && POOL_AVATARS.some((a) => a.id === parsed.avatarId)
          ? parsed.avatarId
          : DEFAULT_AVATAR_ID,
      signedInAt:
        typeof parsed.signedInAt === 'string' ? parsed.signedInAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeLocalAccount(profile: LocalUserProfile): void {
  try {
    window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(profile));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function clearLocalAccount(): void {
  try {
    window.localStorage.removeItem(LOCAL_AUTH_KEY);
  } catch {
    // Ignore storage errors
  }
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'That email is already registered. Try Log In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed.';
    case 'auth/popup-blocked':
      return 'Allow popups for this site to continue with Google.';
    case 'auth/unauthorized-domain':
      return 'Add this domain under Firebase Console -> Authentication -> Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Enable this sign-in method in Firebase Console -> Authentication.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Authentication failed. Please try again.';
  }
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  account: LocalUserProfile | null;
  credits: number;
  onClose: () => void;
  onSaveAccount: (profile: LocalUserProfile, firestoreProfile?: UserFirestoreProfile) => void;
  onLogout: () => void;
  onOpenCredits: () => void;
}

/**
 * Login, Sign Up, and Profile modal backed by Firebase Authentication
 * (Google + Email/Password, no Apple login) and Firestore `users/{userId}`
 * while preserving the exact existing UI and 15 glossy 8-Ball-Pool avatars.
 */
export function AuthModal({
  isOpen,
  initialMode,
  account,
  credits,
  onClose,
  onSaveAccount,
  onLogout,
  onOpenCredits,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError(null);
    setPassword('');
    setSubmitting(false);
    setGoogleSubmitting(false);
    if (account) {
      setName(account.name);
      setEmail(account.email);
      setAvatarId(account.avatarId);
    } else {
      setName('');
      setEmail('');
      setAvatarId(DEFAULT_AVATAR_ID);
    }
  }, [isOpen, initialMode, account]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const selectedAvatar = getPoolAvatar(avatarId);
  const isEditingProfile = Boolean(account);
  const isBusy = submitting || googleSubmitting;

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!isFirebaseConfigured || !auth) {
      setError(
        'Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID.'
      );
      return;
    }

    setGoogleSubmitting(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const fsProfile = await ensureUserProfile(credential.user, {
        avatarId,
      });
      const profile: LocalUserProfile = {
        uid: fsProfile.uid,
        name: fsProfile.name,
        email: fsProfile.email,
        avatarId: fsProfile.avatarId,
        signedInAt: fsProfile.createdAt,
      };
      writeLocalAccount(profile);
      onSaveAccount(profile, fsProfile);
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    // Editing an already signed-in profile updates Firestore name/avatar directly
    if (isEditingProfile && account) {
      const finalName = (trimmedName || account.name).slice(0, 40);
      setSubmitting(true);
      try {
        if (isFirebaseConfigured && account.uid && auth?.currentUser?.uid === account.uid) {
          await updateUserProfileFields(account.uid, {
            name: finalName,
            avatarId,
          });
          if (auth.currentUser.displayName !== finalName) {
            await updateProfile(auth.currentUser, { displayName: finalName }).catch(() => {});
          }
        }
        const updated: LocalUserProfile = {
          ...account,
          name: finalName,
          email: account.email,
          avatarId,
        };
        writeLocalAccount(updated);
        onSaveAccount(updated);
        onClose();
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setError(
        'Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID.'
      );
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const finalName =
        trimmedName ||
        trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ').trim() ||
        'Rider';

      const credential =
        mode === 'signup'
          ? await createUserWithEmailAndPassword(auth, trimmedEmail, password)
          : await signInWithEmailAndPassword(auth, trimmedEmail, password);

      if (mode === 'signup' && finalName) {
        await updateProfile(credential.user, {
          displayName: finalName.slice(0, 40),
        }).catch(() => {});
      }

      const fsProfile = await ensureUserProfile(credential.user, {
        name: mode === 'signup' ? finalName.slice(0, 40) : trimmedName || undefined,
        avatarId,
      });

      const profile: LocalUserProfile = {
        uid: fsProfile.uid,
        name: fsProfile.name,
        email: fsProfile.email,
        avatarId: fsProfile.avatarId,
        signedInAt: fsProfile.createdAt,
      };
      writeLocalAccount(profile);
      onSaveAccount(profile, fsProfile);
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAvatarPick = (nextId: string) => {
    setAvatarId(nextId);
    if (account) {
      const updated: LocalUserProfile = {
        ...account,
        name: name.trim() || account.name,
        avatarId: nextId,
      };
      writeLocalAccount(updated);
      onSaveAccount(updated);
      if (isFirebaseConfigured && account.uid && auth?.currentUser?.uid === account.uid) {
        void updateUserProfileFields(account.uid, { avatarId: nextId }).catch(() => {});
      }
    }
  };

  const handleSignOut = async () => {
    setError(null);
    if (isFirebaseConfigured && auth?.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Proceed with clearing local cache even if remote sign-out fails offline
      }
    }
    clearLocalAccount();
    onLogout();
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nws-auth-modal-title"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/82 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#26262b] bg-[#0b0b0d] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1d1d22] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <PoolAvatar
              avatarId={avatarId}
              className="h-12 w-12 shadow-[0_0_16px_rgba(200,255,0,0.16)]"
            />
            <div className="min-w-0">
              <h2
                id="nws-auth-modal-title"
                className="truncate text-base font-bold text-white"
              >
                {isEditingProfile
                  ? account!.name
                  : mode === 'signup'
                  ? 'Create Rider Profile'
                  : 'Welcome Back'}
              </h2>
              <p className="truncate text-[11px] text-zinc-400">
                {isEditingProfile ? account!.email : selectedAvatar.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-md border border-[#2a2a2e] p-1.5 text-zinc-400 hover:border-white/40 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Login / Sign Up segmented switch when signed out */}
          {!isEditingProfile ? (
            <>
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 rounded-xl border border-[#222227] bg-[#060608] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#C8FF00] text-[#050505]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-[#C8FF00] text-[#050505]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              {/* Google Sign-In (Firebase GoogleAuthProvider, no Apple login) */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGoogleSignIn()}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#2e2e36] bg-[#121216] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-white/40 hover:bg-[#19191f] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {googleSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#C8FF00]" aria-hidden="true" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.1-1.6H12z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#1e1e24]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
                  or email
                </span>
                <span className="h-px flex-1 bg-[#1e1e24]" />
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-[#222227] bg-[#111114] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <Zap className="h-4 w-4 text-[#C8FF00]" aria-hidden="true" />
                <span className="font-mono font-semibold text-white tabular-nums">
                  {credits} {credits === 1 ? 'Credit' : 'Credits'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCredits();
                }}
                className="font-semibold text-[#C8FF00] hover:underline cursor-pointer"
              >
                Add Credits
              </button>
            </div>
          )}

          {/* Display Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="nws-auth-name"
              className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400"
            >
              Display Name
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="nws-auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aryan"
                className="w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none"
              />
            </div>
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="nws-auth-email"
              className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="nws-auth-email"
                type="email"
                required
                readOnly={isEditingProfile}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none ${
                  isEditingProfile ? 'cursor-default opacity-75' : ''
                }`}
              />
            </div>
          </div>

          {/* Password (Email/Password Firebase Auth when signed out) */}
          {!isEditingProfile && (
            <div className="space-y-1.5">
              <label
                htmlFor="nws-auth-password"
                className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  id="nws-auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                  className="w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* 15 Glossy 8-Ball-Pool-Style Avatar Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-[0.08em] text-zinc-400">
                Choose Avatar ({POOL_AVATARS.length})
              </span>
              <span className="font-medium text-[#C8FF00]">{selectedAvatar.name}</span>
            </div>

            <div
              role="radiogroup"
              aria-label="Choose profile avatar"
              className="grid grid-cols-5 gap-2 rounded-xl border border-[#1f1f25] bg-[#060608] p-2.5"
            >
              {POOL_AVATARS.map((item) => {
                const selected = item.id === avatarId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={item.name}
                    onClick={() => handleQuickAvatarPick(item.id)}
                    className={`group relative flex items-center justify-center rounded-full p-0.5 transition-transform cursor-pointer ${
                      selected
                        ? 'scale-105 ring-2 ring-[#C8FF00] shadow-[0_0_12px_rgba(200,255,0,0.35)]'
                        : 'opacity-85 hover:scale-105 hover:opacity-100 hover:ring-1 hover:ring-white/40'
                    }`}
                  >
                    <PoolAvatar avatarId={item.id} className="h-12 w-12" />
                    {selected && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#050505] bg-[#C8FF00] text-[#050505]">
                        <Check className="h-2.5 w-2.5 stroke-[3.2]" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {!isFirebaseConfigured && !isEditingProfile && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
              Set <code className="font-mono">NEXT_PUBLIC_FIREBASE_API_KEY</code>,{' '}
              <code className="font-mono">NEXT_PUBLIC_FIREBASE_PROJECT_ID</code>, and{' '}
              <code className="font-mono">NEXT_PUBLIC_FIREBASE_APP_ID</code> to enable Google and
              Email/Password sign-in.
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-400">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              disabled={isBusy}
              className="btn-lime-glow inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>
                {isEditingProfile
                  ? 'Save Profile'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Log In'}
              </span>
            </button>

            {isEditingProfile && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSignOut()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2a2a30] bg-[#111114] py-2 text-xs font-semibold text-zinc-300 hover:border-rose-400/60 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
