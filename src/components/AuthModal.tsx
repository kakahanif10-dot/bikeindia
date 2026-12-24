import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, LogOut, Mail, User, X, Zap } from 'lucide-react';
import { DEFAULT_AVATAR_ID, POOL_AVATARS, PoolAvatar, getPoolAvatar } from './PoolAvatar';

export interface LocalUserProfile {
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

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  account: LocalUserProfile | null;
  credits: number;
  onClose: () => void;
  onSaveAccount: (profile: LocalUserProfile) => void;
  onLogout: () => void;
  onOpenCredits: () => void;
}

/**
 * Pure client-side (localStorage cache only) Login, Sign Up, and Profile modal
 * featuring 15 custom glossy 8 Ball Pool-style avatar selections.
 * Sends zero credentials to any remote backend, Firebase, or Supabase service.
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
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError(null);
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    const finalName =
      trimmedName ||
      account?.name ||
      trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ').trim() ||
      'Rider';

    const profile: LocalUserProfile = {
      name: finalName.slice(0, 40),
      email: trimmedEmail.slice(0, 100),
      avatarId,
      signedInAt: account?.signedInAt || new Date().toISOString(),
    };

    writeLocalAccount(profile);
    onSaveAccount(profile);
    onClose();
  };

  const handleQuickAvatarPick = (nextId: string) => {
    setAvatarId(nextId);
    if (account) {
      const updated: LocalUserProfile = {
        ...account,
        name: name.trim() || account.name,
        email: email.trim().toLowerCase() || account.email,
        avatarId: nextId,
      };
      writeLocalAccount(updated);
      onSaveAccount(updated);
    }
  };

  const isEditingProfile = Boolean(account);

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
            <PoolAvatar avatarId={avatarId} className="h-12 w-12 shadow-[0_0_16px_rgba(200,255,0,0.16)]" />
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

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Login / Sign Up segmented switch when signed out */}
          {!isEditingProfile ? (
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
            <label htmlFor="nws-auth-name" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
              Display Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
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
            <label htmlFor="nws-auth-email" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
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

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-400">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              className="btn-lime-glow w-full rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all cursor-pointer"
            >
              {isEditingProfile
                ? 'Save Profile'
                : mode === 'signup'
                ? 'Create Account'
                : 'Log In'}
            </button>

            {isEditingProfile && (
              <button
                type="button"
                onClick={() => {
                  clearLocalAccount();
                  onLogout();
                  onClose();
                }}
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
