import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

const WHOP_LOADER_SRC = 'https://js.whop.com/static/checkout/loader.js';
const MAIN_PASS_KEYS: WhopProductKey[] = ['rider', 'basic', 'creator'];
const PACK_KEYS: WhopProductKey[] = ['pack-60', 'pack-130', 'pack-230'];

function ensureWhopLoaderScript(): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector(`script[src="${WHOP_LOADER_SRC}"]`);
  if (!existing) {
    const script = document.createElement('script');
    script.src = WHOP_LOADER_SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
    return;
  }
  // Trigger a fresh loader pass if React mounted a new checkout container after initial load
  const refreshed = document.createElement('script');
  refreshed.src = `${WHOP_LOADER_SRC}?v=${Date.now()}`;
  refreshed.async = true;
  refreshed.setAttribute('data-whop-reinit', 'true');
  document.head.appendChild(refreshed);
  window.setTimeout(() => refreshed.remove(), 4000);
}

function isTrustedWhopOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === 'whop.com' || host.endsWith('.whop.com');
  } catch {
    return false;
  }
}

export function WhopCheckoutModal({
  isOpen,
  productKey,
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
  const [embedIframeFallback, setEmbedIframeFallback] = useState(false);
  const [loaderReady, setLoaderReady] = useState(false);
  const embedContainerRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  const activeProduct = WHOP_PRODUCTS[productKey] || WHOP_PRODUCTS.rider;
  const isPack = PACK_KEYS.includes(activeProduct.key);
  const switcherKeys = isPack ? PACK_KEYS : MAIN_PASS_KEYS;

  const userEmail = (user?.email || session?.customerEmail || '').trim();
  const userId = user?.uid || session?.userSessionId || session?.sessionId || '';
  const userSessionId = session?.userSessionId || session?.sessionId || '';

  const envPlanId = getWhopProductPlanId(activeProduct.key);
  const fallbackLegacyPlanId =
    activeProduct.planId === 'pro'
      ? session?.whopPlans.pro || ''
      : session?.whopPlans.enthusiast || '';
  const resolvedPlanId = envPlanId || fallbackLegacyPlanId || null;

  const checkoutUrl = buildWhopCheckoutUrl(activeProduct.key, {
    uid: userId,
    email: userEmail || null,
  });

  const embedUrl =
    buildWhopEmbedUrl(activeProduct.key, {
      uid: userId,
      email: userEmail || null,
      userSessionId: userSessionId || null,
    }) ||
    (resolvedPlanId
      ? `https://whop.com/checkout/${encodeURIComponent(
          resolvedPlanId
        )}?embed=1&metadata[userId]=${encodeURIComponent(userId)}${
          userSessionId
            ? `&metadata[userSessionId]=${encodeURIComponent(userSessionId)}`
            : ''
        }${userEmail ? `&email=${encodeURIComponent(userEmail)}` : ''}`
      : null);

  const backupNewTabUrl = checkoutUrl || embedUrl;

  useEffect(() => {
    const nextEmail = user?.email || session?.customerEmail || '';
    if (nextEmail) {
      setEmailInput(nextEmail);
    }
  }, [user?.email, session?.customerEmail]);

  // Reset embed state whenever modal opens or selected product changes
  useEffect(() => {
    if (!isOpen) {
      completedRef.current = false;
      setEmbedIframeFallback(false);
      setLoaderReady(false);
      return;
    }

    completedRef.current = false;
    setEmbedIframeFallback(false);
    setLoaderReady(false);

    if (resolvedPlanId) {
      ensureWhopLoaderScript();
      // If Whop loader.js has not mounted an iframe into the embed container after 2.2s,
      // seamlessly fall back to the inline Whop iframe checkout so popup stays usable.
      const fallbackTimer = window.setTimeout(() => {
        const hasInjectedFrame = Boolean(
          embedContainerRef.current?.querySelector('iframe')
        );
        if (hasInjectedFrame) {
          setLoaderReady(true);
        } else {
          setEmbedIframeFallback(true);
        }
      }, 2200);
      return () => window.clearTimeout(fallbackTimer);
    } else if (embedUrl) {
      setEmbedIframeFallback(true);
    }
  }, [isOpen, activeProduct.key, resolvedPlanId, embedUrl]);

  // Register Whop Embedded Checkout completion callback & postMessage listener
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

    const win = window as unknown as Record<string, unknown>;
    win.nwsWhopCheckoutComplete = () => {
      triggerComplete();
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
      delete win.nwsWhopCheckoutComplete;
      window.removeEventListener('message', handleMessage);
    };
  }, [isOpen, activeProduct.key, activeProduct.credits, onPaymentComplete]);

  // Keep server session credits polling lightly as a secondary check when Firebase is absent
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

  const metadataJson = JSON.stringify({
    userId,
    ...(userSessionId ? { userSessionId } : {}),
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whop-checkout-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/85 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2a2a2e] bg-[#0a0a0c] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#222224] px-5 py-4 sm:px-6">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#C8FF00]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>NextWallStreet Checkout · Whop</span>
                </div>
                <h2
                  id="whop-checkout-title"
                  className="mt-1 font-display text-lg font-bold text-white sm:text-xl"
                >
                  {activeProduct.label} · ₹{activeProduct.priceInr.toLocaleString('en-IN')}
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  One-time payment (Supports UPI &amp; Cards). No auto-renewal. · +{activeProduct.credits} credits
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close checkout"
                className="rounded-md border border-[#2a2a2e] p-1.5 text-zinc-400 hover:border-white/40 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Product Switcher (INR One-Time Passes or Credit Packs) */}
            <div className="grid grid-cols-3 gap-2 border-b border-[#222224] bg-[#050505] px-5 py-3 sm:px-6">
              {switcherKeys.map((key) => {
                const item = WHOP_PRODUCTS[key];
                const isSelected = key === activeProduct.key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSwitchProduct(key)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer sm:p-3 ${
                      isSelected
                        ? 'border-[#C8FF00] bg-[#C8FF00]/10'
                        : 'border-[#222224] bg-[#111113] hover:border-zinc-500'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="truncate text-[11px] font-bold text-zinc-100 sm:text-xs">
                        {item.key === 'pack-60'
                          ? '60 Pack'
                          : item.key === 'pack-130'
                          ? '130 Pack'
                          : item.key === 'pack-230'
                          ? '230 Pack'
                          : item.label}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#C8FF00] tabular-nums sm:text-xs">
                        ₹{item.priceInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-zinc-400 tabular-nums">
                      {item.credits} credits
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Account Email Confirmation (only shown when user has no email yet) */}
            {!userEmail && (
              <form
                onSubmit={handleSaveEmail}
                className="flex flex-col gap-2 border-b border-[#222224] bg-[#111113] px-5 py-3 sm:flex-row sm:items-center sm:px-6"
              >
                <label
                  htmlFor="buyer-email-bind"
                  className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-300"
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
                  className="min-w-0 flex-1 rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-1.5 text-xs text-zinc-100 focus:border-[#C8FF00] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={emailStatus === 'saving'}
                  className="shrink-0 rounded-md bg-[#C8FF00] px-3.5 py-1.5 text-xs font-bold text-[#050505] hover:bg-[#d8ff40] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {emailStatus === 'saved'
                    ? 'Saved'
                    : emailStatus === 'saving'
                    ? 'Saving...'
                    : 'Save Email'}
                </button>
              </form>
            )}
            {emailError && (
              <p role="alert" className="bg-[#111113] px-6 pb-2 text-xs text-rose-400">
                {emailError}
              </p>
            )}

            {/* Embedded Whop Checkout Container */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {resolvedPlanId || embedUrl ? (
                <div className="relative min-h-[460px] overflow-hidden rounded-xl border border-[#222224] bg-[#0e0e12]">
                  {!embedIframeFallback && resolvedPlanId ? (
                    <>
                      {!loaderReady && (
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
                          <Loader2 className="h-5 w-5 animate-spin text-[#C8FF00]" aria-hidden="true" />
                          <span>Loading secure Whop checkout…</span>
                        </div>
                      )}
                      <div
                        ref={embedContainerRef}
                        key={`${activeProduct.key}-${resolvedPlanId}-${userId}`}
                        className="relative z-10 min-h-[460px] w-full"
                        data-whop-checkout-plan-id={resolvedPlanId}
                        data-whop-checkout-url={checkoutUrl || undefined}
                        data-whop-checkout-theme="dark"
                        data-whop-checkout-skip-redirect="true"
                        data-whop-checkout-prefill-email={userEmail || undefined}
                        data-whop-checkout-email={userEmail || undefined}
                        data-whop-checkout-metadata={metadataJson}
                        data-whop-checkout-on-complete="nwsWhopCheckoutComplete"
                      />
                    </>
                  ) : embedUrl ? (
                    <iframe
                      key={`${activeProduct.key}-iframe-${userId}`}
                      src={embedUrl}
                      title={`Whop Checkout for ${activeProduct.label}`}
                      className="h-[480px] w-full border-0"
                      allow="payment *; clipboard-write"
                    />
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-[#222224] bg-[#111113] p-5">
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

                  <div className="rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/[0.06] p-3.5 text-xs text-zinc-200 space-y-1.5">
                    <p className="font-semibold text-[#C8FF00]">
                      Whop checkout link is not configured yet
                    </p>
                    <p className="text-zinc-300 leading-relaxed">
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
              )}
            </div>

            {/* Footer: Safe Mobile Backup Link + Real-Time Sync Notice */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222224] bg-[#070709] px-5 py-3 text-[11px] sm:px-6">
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
