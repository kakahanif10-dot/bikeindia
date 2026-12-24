import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import { Loader2, Lock, LogOut, Mail, Phone, ShieldCheck, X, Zap } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../../lib/firebase';
import { ensureUserProfile, type UserFirestoreProfile } from '../../lib/userStore';
import { DEFAULT_AVATAR_ID, POOL_AVATARS, PoolAvatar } from './PoolAvatar';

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
    case 'auth/invalid-phone-number':
      return 'Enter a valid phone number with country code (e.g. +919876543210 or +6281234567890).';
    case 'auth/invalid-verification-code':
      return 'Incorrect OTP code. Please check and try again.';
    case 'auth/code-expired':
      return 'OTP code expired. Request a new code.';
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
 * Direct Firebase Authentication modal (Google, Email/Password, and Phone OTP).
 * Display name and one of the 15 glossy 8-Ball-Pool avatars are auto-assigned
 * automatically in Firestore `users/{uid}` without manual picker/name fields.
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
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore clear errors after unmount
      }
      recaptchaRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      clearRecaptcha();
      return;
    }
    setMode(initialMode);
    setAuthMethod('email');
    setError(null);
    setEmail('');
    setPassword('');
    setPhoneNumber('');
    setOtpCode('');
    setConfirmationResult(null);
    setSubmitting(false);
    setGoogleSubmitting(false);
  }, [isOpen, initialMode]);

  useEffect(() => {
    return () => clearRecaptcha();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isSignedIn = Boolean(account);
  const isBusy = submitting || googleSubmitting;

  const finishFirebaseLogin = async (fsProfile: UserFirestoreProfile) => {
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
  };

  const missingConfigMessage =
    'Firebase is not configured. Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID.';

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!isFirebaseConfigured || !auth) {
      setError(missingConfigMessage);
      return;
    }

    setGoogleSubmitting(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const fsProfile = await ensureUserProfile(credential.user);
      await finishFirebaseLogin(fsProfile);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isFirebaseConfigured || !auth) {
      setError(missingConfigMessage);
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const credential =
        mode === 'signup'
          ? await createUserWithEmailAndPassword(auth, trimmedEmail, password)
          : await signInWithEmailAndPassword(auth, trimmedEmail, password);

      const fsProfile = await ensureUserProfile(credential.user);
      await finishFirebaseLogin(fsProfile);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isFirebaseConfigured || !auth) {
      setError(missingConfigMessage);
      return;
    }

    if (confirmationResult) {
      const cleanCode = otpCode.replace(/\D/g, '');
      if (cleanCode.length < 6) {
        setError('Enter the 6-digit OTP code sent to your phone.');
        return;
      }

      setSubmitting(true);
      try {
        const credential = await confirmationResult.confirm(cleanCode);
        const fsProfile = await ensureUserProfile(credential.user);
        clearRecaptcha();
        await finishFirebaseLogin(fsProfile);
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const normalizedPhone = phoneNumber.replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
      setError('Include country code, e.g. +919876543210 or +6281234567890.');
      return;
    }

    setSubmitting(true);
    try {
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, 'nws-recaptcha-container', {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, normalizedPhone, verifier);
      setConfirmationResult(result);
    } catch (err) {
      clearRecaptcha();
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    clearRecaptcha();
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
      <div onClick={onClose} className="absolute inset-0 bg-black/82 backdrop-blur-sm" />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-[#26262b] bg-[#0b0b0d] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1d1d22] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            {isSignedIn && (
              <PoolAvatar
                avatarId={account!.avatarId}
                className="h-11 w-11 shadow-[0_0_16px_rgba(200,255,0,0.16)]"
              />
            )}
            <div className="min-w-0">
              <h2 id="nws-auth-modal-title" className="truncate text-base font-bold text-white">
                {isSignedIn
                  ? account!.name
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Log In'}
              </h2>
              <p className="truncate text-[11px] text-zinc-400">
                {isSignedIn ? account!.email : 'Google, Email, or Phone'}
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

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {isSignedIn ? (
            <>
              <div className="flex items-center justify-between rounded-xl border border-[#222227] bg-[#111114] px-3.5 py-3 text-xs">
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

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSignOut()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2a2a30] bg-[#111114] py-2.5 text-xs font-semibold text-zinc-200 hover:border-rose-400/60 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <>
              {/* Google Sign-In */}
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
                  or
                </span>
                <span className="h-px flex-1 bg-[#1e1e24]" />
              </div>

              {/* Method toggle: Email vs Phone */}
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="grid grid-cols-2 gap-1 rounded-xl border border-[#222227] bg-[#060608] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'email'}
                  onClick={() => {
                    clearRecaptcha();
                    setConfirmationResult(null);
                    setOtpCode('');
                    setAuthMethod('email');
                    setError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                    authMethod === 'email'
                      ? 'bg-[#C8FF00] text-[#050505]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMethod === 'phone'}
                  onClick={() => {
                    setAuthMethod('phone');
                    setError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                    authMethod === 'phone'
                      ? 'bg-[#C8FF00] text-[#050505]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Phone</span>
                </button>
              </div>

              {authMethod === 'email' ? (
                <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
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
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none"
                      />
                    </div>
                  </div>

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

                  {error && (
                    <p role="alert" className="text-xs font-medium text-rose-400">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="btn-lime-glow inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
                  >
                    {submitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>{mode === 'signup' ? 'Create Account' : 'Log In'}</span>
                  </button>

                  <p className="text-center text-[11px] text-zinc-400">
                    {mode === 'signup' ? 'Already have an account?' : 'Need an account?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode(mode === 'signup' ? 'login' : 'signup');
                        setError(null);
                      }}
                      className="font-semibold text-[#C8FF00] hover:underline cursor-pointer"
                    >
                      {mode === 'signup' ? 'Log In' : 'Sign Up'}
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={(e) => void handlePhoneSubmit(e)} className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="nws-auth-phone"
                      className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400"
                    >
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                        aria-hidden="true"
                      />
                      <input
                        id="nws-auth-phone"
                        type="tel"
                        required
                        readOnly={Boolean(confirmationResult)}
                        autoComplete="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+919876543210"
                        className={`w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none ${
                          confirmationResult ? 'cursor-default opacity-75' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {confirmationResult && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="nws-auth-otp"
                        className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400"
                      >
                        OTP Verification Code
                      </label>
                      <div className="relative">
                        <ShieldCheck
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                          aria-hidden="true"
                        />
                        <input
                          id="nws-auth-otp"
                          type="text"
                          inputMode="numeric"
                          required
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit code"
                          className="w-full rounded-lg border border-[#27272c] bg-[#060608] py-2.5 pl-9 pr-3 font-mono text-sm tracking-[0.2em] text-white placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[#C8FF00] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div id="nws-recaptcha-container" />

                  {error && (
                    <p role="alert" className="text-xs font-medium text-rose-400">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="btn-lime-glow inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
                  >
                    {submitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>{confirmationResult ? 'Verify & Enter' : 'Send OTP Code'}</span>
                  </button>

                  {confirmationResult && (
                    <button
                      type="button"
                      onClick={() => {
                        clearRecaptcha();
                        setConfirmationResult(null);
                        setOtpCode('');
                        setError(null);
                      }}
                      className="w-full text-center text-[11px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Change phone number
                    </button>
                  )}
                </form>
              )}

              {!isFirebaseConfigured && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                  Set <code className="font-mono">NEXT_PUBLIC_FIREBASE_API_KEY</code>,{' '}
                  <code className="font-mono">NEXT_PUBLIC_FIREBASE_PROJECT_ID</code>, and{' '}
                  <code className="font-mono">NEXT_PUBLIC_FIREBASE_APP_ID</code> to enable login.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
