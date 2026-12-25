import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Loader2, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import {
  buildWhopCheckoutUrl,
  buildWhopEmbedUrl,
  getWhopProductPlanId,
  WHOP_PRODUCTS,
  type WhopProductKey,
} from '../../lib/whop';
import type { PlanId, SessionInfo } from '../types';

interface WhopCheckoutModalProps {
  isOpen: boolean;
  productKey: WhopProductKey;
  prewarmKeys?: WhopProductKey[];
  selectedPlan: PlanId;
  onSelectProduct: (productKey: WhopProductKey) => void;
  onSelectPlan: (planId: PlanId) => void;
  user: { uid: string; email?: string | null; name?: string | null } | null;
  session: SessionInfo | null;
  onClose: () => void;
  onPaymentComplete: (info?: { productKey: WhopProductKey; creditsAdded?: number }) => void;
  onSessionRefresh: () => Promise<number>;
  onBindEmail: (email: string) => Promise<{ ok: boolean; error?: string }>;
}

const ALL_PRODUCT_KEYS: WhopProductKey[] = [
  'rider',
  'basic',
  'creator',
  'pack-60',
  'pack-130',
  'pack-230',
];
const MAIN_PASS_KEYS: WhopProductKey[] = ['rider', 'basic', 'creator'];
const PACK_KEYS: WhopProductKey[] = ['pack-60', 'pack-130', 'pack-230'];

function isTrustedWhopOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === 'whop.com' || host.endsWith('.whop.com');
  } catch {
    return false;
  }
}

function getShortLabel(key: WhopProductKey): string {
  switch (key) {
    case 'rider':
      return 'Rider';
    case 'basic':
      return 'Basic';
    case 'creator':
      return 'Creator';
    case 'pack-60':
      return '60 Pack';
    case 'pack-130':
      return '130 Pack';
    case 'pack-230':
      return '230 Pack';
  }
}

function buildDirectFastEmbedUrl(
  key: WhopProductKey,
  opts: {
    userId: string;
    userEmail: string;
    userSessionId: string;
    fallbackLegacyPlanId: string;
  }
): string | null {
  const fromEnv = buildWhopEmbedUrl(key, {
    uid: opts.userId,
    email: opts.userEmail || null,
    userSessionId: opts.userSessionId || null,
  });

  if (fromEnv) {
    try {
      const url = new URL(fromEnv);
      url.searchParams.set('embed', '1');
      url.searchParams.set('theme', 'dark');
      url.searchParams.set('skip_redirect', '1');
      return url.toString();
    } catch {
      return fromEnv;
    }
  }

  const planId = getWhopProductPlanId(key) || opts.fallbackLegacyPlanId;
  if (!planId) return null;

  const url = new URL(`https://whop.com/checkout/${encodeURIComponent(planId)}`);
  url.searchParams.set('embed', '1');
  url.searchParams.set('theme', 'dark');
  url.searchParams.set('skip_redirect', '1');
  if (opts.userId) url.searchParams.set('metadata[userId]', opts.userId);
  if (opts.userSessionId) url.searchParams.set('metadata[userSessionId]', opts.userSessionId);
  if (opts.userEmail && opts.userEmail.includes('@')) {
    url.searchParams.set('email', opts.userEmail.toLowerCase());
  }
  return url.toString();
}

export function WhopCheckoutModal({
  isOpen,
  productKey,
  prewarmKeys = [],
  onSelectProduct,
  onSelectPlan,
  user,
  session,
  onClose,
  onPaymentComplete,
  onSessionRefresh,
  onBindEmail,
}: WhopCheckoutModalProps) {
  const [emailInput, setEmailInput] = useState(user?.email || session?.customerEmail || '');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [mountedKeys, setMountedKeys] = useState<WhopProductKey[]>([]);
  const [loadedMap, setLoadedMap] = useState<Partial<Record<WhopProductKey, boolean>>>({});
  const completedRef = useRef(false);
  const prevUserIdRef = useRef<string>('');

  const activeProduct = WHOP_PRODUCTS[productKey] || WHOP_PRODUCTS.rider;
  const isPack = PACK_KEYS.includes(activeProduct.key);
  const switcherKeys = isPack ? PACK_KEYS : MAIN_PASS_KEYS;

  const userEmail = (user?.email || session?.customerEmail || '').trim();
  const userId = user?.uid || session?.userSessionId || session?.sessionId || '';
  const userSessionId = session?.userSessionId || session?.sessionId || '';

  // Compute direct embed URLs for all 6 products once per user identity
  const embedUrlMap = useMemo(() => {
    const map: Record<WhopProductKey, string | null> = {
      rider: null,
      basic: null,
      creator: null,
      'pack-60': null,
      'pack-130': null,
      'pack-230': null,
    };
    for (const key of ALL_PRODUCT_KEYS) {
      const legacyPlan =
        WHOP_PRODUCTS[key].planId === 'pro'
          ? session?.whopPlans.pro || ''
          : session?.whopPlans.enthusiast || '';
      map[key] = buildDirectFastEmbedUrl(key, {
        userId,
        userEmail,
        userSessionId,
        fallbackLegacyPlanId: legacyPlan,
      });
    }
    return map;
  }, [userId, userEmail, userSessionId, session?.whopPlans.enthusiast, session?.whopPlans.pro]);

  const activeEmbedUrl = embedUrlMap[activeProduct.key];
  const backupNewTabUrl =
    buildWhopCheckoutUrl(activeProduct.key, {
      uid: userId,
      email: userEmail || null,
    }) || activeEmbedUrl;

  useEffect(() => {
    const nextEmail = user?.email || session?.customerEmail || '';
    if (nextEmail) setEmailInput(nextEmail);
  }, [user?.email, session?.customerEmail]);

  // Reset keep-alive iframe pool cleanly only if the signed-in user identity changes
  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== userId) {
      setMountedKeys([]);
      setLoadedMap({});
    }
    prevUserIdRef.current = userId;
  }, [userId]);

  // Immediately mount the active key and any hovered/touched prewarm keys
  useEffect(() => {
    const urgent = Array.from(new Set<WhopProductKey>([productKey, ...prewarmKeys]));
    setMountedKeys((prev) => {
      const merged = [...prev];
      let changed = false;
      for (const k of urgent) {
        if (!embedUrlMap[k]) continue;
        if (!merged.includes(k)) {
          merged.push(k);
          changed = true;
        }
      }
      return changed ? merged : prev;
    });
  }, [productKey, prewarmKeys, embedUrlMap]);

  // Background idle pre-warm for all 6 configured Whop checkouts once the user is signed in
  // so clicking ANY of the 6 plans/packs opens immediately with zero loading delay.
  useEffect(() => {
    if (!user?.uid) return;

    const configuredKeys = ALL_PRODUCT_KEYS.filter((k) => Boolean(embedUrlMap[k]));
    if (configuredKeys.length === 0) return;

    let cancelled = false;
    const timers: number[] = [];

    const startStaggeredPrewarm = () => {
      configuredKeys.forEach((key, idx) => {
        const timerId = window.setTimeout(() => {
          if (cancelled) return;
          setMountedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
        }, idx * 320);
        timers.push(timerId);
      });
    };

    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | null = null;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(startStaggeredPrewarm, { timeout: 1200 });
    } else {
      timers.push(window.setTimeout(startStaggeredPrewarm, 450));
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [user?.uid, embedUrlMap]);

  // Reset completion guard each time modal opens
  useEffect(() => {
    if (isOpen) {
      completedRef.current = false;
    }
  }, [isOpen, activeProduct.key]);

  // Lock background page scroll only while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Listen to Whop checkout completion events via postMessage (strict origin check)
  useEffect(() => {
    if (!isOpen) return;

    const triggerComplete = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onPaymentComplete({
        productKey: activeProduct.key,
        creditsAdded: activeProduct.credits,
      });
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedWhopOrigin(event.origin)) return;
      const raw = event.data;
      if (!raw) return;

      const text =
        typeof raw === 'string'
          ? raw.toLowerCase()
          : JSON.stringify(raw).toLowerCase();

      if (
        text.includes('payment.succeeded') ||
        text.includes('checkout.completed') ||
        text.includes('checkout_complete') ||
        text.includes('oncomplete') ||
        text.includes('whop-checkout-complete') ||
        text.includes('"status":"paid"') ||
        text.includes('"status":"succeeded"')
      ) {
        triggerComplete();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [isOpen, activeProduct.key, activeProduct.credits, onPaymentComplete]);

  // Secondary session polling only when Firebase is not configured
  useEffect(() => {
    if (!isOpen || user?.uid) return;
    const startingCredits = session?.credits ?? 0;
    const timer = window.setInterval(async () => {
      const updatedCredits = await onSessionRefresh();
      if (updatedCredits > startingCredits) {
        onClose();
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isOpen, user?.uid, onClose, onSessionRefresh, session?.credits]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailStatus('saving');
    const result = await onBindEmail(emailInput);
    if (!result.ok) {
      setEmailStatus('error');
      setEmailError(result.error || 'Could not bind email.');
      return;
    }
    setEmailStatus('saved');
    window.setTimeout(() => setEmailStatus('idle'), 2500);
  };

  const handleSwitchProduct = (nextKey: WhopProductKey) => {
    onSelectProduct(nextKey);
    onSelectPlan(WHOP_PRODUCTS[nextKey].planId);
  };

  const isActiveLoaded = Boolean(loadedMap[activeProduct.key]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 transition-opacity duration-150 ${
        isOpen
          ? 'visible opacity-100 pointer-events-auto'
          : 'invisible opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-labelledby="whop-checkout-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/82 backdrop-blur-sm"
      />

      {/* Spacious, comfortable non-zoomed Pop-Up shell kept alive in DOM for 0ms open */}
      <div
        className={`relative z-10 flex h-[93dvh] w-[98vw] max-w-[940px] flex-col overflow-hidden rounded-2xl border border-[#2a2a2e] bg-[#0a0a0c] shadow-[0_24px_80px_rgba(0,0,0,0.9)] transition-transform duration-150 sm:h-[90dvh] sm:max-h-[840px] sm:w-[95vw] ${
          isOpen ? 'scale-100 translate-y-0' : 'scale-[0.985] translate-y-2'
        }`}
      >
        {/* Compact single-row header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#222224] px-4 py-2.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-[#C8FF00]">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Whop Checkout</span>
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <h2
                id="whop-checkout-title"
                className="truncate font-display text-sm font-bold text-white sm:text-base"
              >
                {activeProduct.label} · ₹{activeProduct.priceInr.toLocaleString('en-IN')}
              </h2>
              <span className="rounded bg-[#C8FF00]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C8FF00] tabular-nums">
                +{activeProduct.credits} credits
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10.5px] text-zinc-400">
              One-time payment (Supports UPI &amp; Cards). No auto-renewal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="shrink-0 rounded-lg border border-[#2a2a2e] p-1.5 text-zinc-400 transition-colors hover:border-white/40 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Ultra-compact product switcher (keeps 85%+ height for checkout viewport) */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#1f1f22] bg-[#050505] px-3 py-2 sm:px-5">
          {switcherKeys.map((key) => {
            const item = WHOP_PRODUCTS[key];
            const isSelected = key === activeProduct.key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSwitchProduct(key)}
                className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer sm:px-3 sm:text-xs ${
                  isSelected
                    ? 'border-[#C8FF00] bg-[#C8FF00]/12 text-white'
                    : 'border-[#222224] bg-[#111113] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                }`}
              >
                <span>{getShortLabel(key)}</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    isSelected ? 'text-[#C8FF00]' : 'text-zinc-300'
                  }`}
                >
                  ₹{item.priceInr.toLocaleString('en-IN')}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleSwitchProduct(isPack ? 'rider' : 'pack-60')}
            className="shrink-0 whitespace-nowrap rounded-lg border border-[#26262a] bg-transparent px-2.5 py-1.5 text-[10.5px] font-medium text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer"
          >
            {isPack ? 'View Passes' : 'Credit Packs'}
          </button>
        </div>

        {/* Receipt Email input only when signed-in user has no email (e.g. phone OTP) */}
        {!userEmail && (
          <form
            onSubmit={handleSaveEmail}
            className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#222224] bg-[#111113] px-4 py-2 sm:px-5"
          >
            <label
              htmlFor="buyer-email-bind"
              className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-zinc-300"
            >
              <Mail className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
              <span>Receipt email</span>
            </label>
            <input
              id="buyer-email-bind"
              type="email"
              placeholder="you@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              required
              className="min-w-[160px] flex-1 rounded-md border border-[#2c2c30] bg-[#050505] px-2.5 py-1 text-xs text-zinc-100 focus:border-[#C8FF00] focus:outline-none"
            />
            <button
              type="submit"
              disabled={emailStatus === 'saving'}
              className="shrink-0 rounded-md bg-[#C8FF00] px-3 py-1 text-[11px] font-bold text-[#050505] hover:bg-[#d8ff40] disabled:opacity-60 cursor-pointer"
            >
              {emailStatus === 'saved'
                ? 'Saved'
                : emailStatus === 'saving'
                ? 'Saving...'
                : 'Save'}
            </button>
          </form>
        )}
        {emailError && (
          <p role="alert" className="shrink-0 bg-[#111113] px-5 pb-1.5 text-xs text-rose-400">
            {emailError}
          </p>
        )}

        {/* Full-bleed edge-to-edge checkout viewport — zero zoom, zero double-padding, keep-alive iframe pool */}
        <div className="relative min-h-0 flex-1 w-full overflow-hidden bg-[#0e0e12]">
          {activeEmbedUrl ? (
            <>
              {!isActiveLoaded && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0e0e12] text-xs text-zinc-400">
                  <Loader2 className="h-5 w-5 animate-spin text-[#C8FF00]" aria-hidden="true" />
                  <span>Preparing instant checkout…</span>
                </div>
              )}

              {mountedKeys.map((key) => {
                const src = embedUrlMap[key];
                if (!src) return null;
                const isActive = key === activeProduct.key;
                return (
                  <iframe
                    key={`${key}-${userId}`}
                    src={src}
                    title={`Whop Checkout for ${WHOP_PRODUCTS[key].label}`}
                    loading="eager"
                    allow="payment *; clipboard-write; autoplay"
                    onLoad={() =>
                      setLoadedMap((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
                    }
                    className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-100 ${
                      isActive
                        ? 'z-20 opacity-100 pointer-events-auto visible'
                        : 'z-0 opacity-0 pointer-events-none invisible'
                    }`}
                  />
                );
              })}
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <div className="w-full max-w-md space-y-4 rounded-xl border border-[#222224] bg-[#111113] p-5">
                <div className="flex items-start justify-between gap-4 border-b border-[#222224] pb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">
                      {activeProduct.label}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      One-time payment (Supports UPI &amp; Cards). No auto-renewal.
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-extrabold text-white tabular-nums">
                      ₹{activeProduct.priceInr.toLocaleString('en-IN')}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-[#C8FF00] tabular-nums">
                      +{activeProduct.credits} credits
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/[0.06] p-3.5 text-xs text-zinc-200">
                  <p className="font-semibold text-[#C8FF00]">
                    Whop checkout link is not configured yet
                  </p>
                  <p className="leading-relaxed text-zinc-300">
                    Set{' '}
                    <code className="font-mono text-[11px] text-[#C8FF00]">
                      {activeProduct.envVar}
                    </code>{' '}
                    and{' '}
                    <code className="font-mono text-[11px] text-[#C8FF00]">
                      WHOP_WEBHOOK_SECRET
                    </code>{' '}
                    in your environment settings to display the embedded UPI &amp; card checkout here.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Slim footer: Real-time sync indicator + Safe mobile backup link */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#222224] bg-[#070709] px-4 py-2 text-[10.5px] sm:px-5 sm:text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
            <span>Credits update automatically after payment</span>
          </span>

          {backupNewTabUrl && (
            <a
              href={backupNewTabUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-zinc-300 underline decoration-zinc-600 underline-offset-2 transition-colors hover:text-[#C8FF00]"
            >
              <span>Open in new tab if UPI popup is blocked</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
