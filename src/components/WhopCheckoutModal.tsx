import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { PRICING_PLANS } from '../data/presets';
import type { PlanId, SessionInfo } from '../types';

interface WhopCheckoutModalProps {
  isOpen: boolean;
  selectedPlan: PlanId;
  onSelectPlan: (planId: PlanId) => void;
  session: SessionInfo | null;
  onClose: () => void;
  onSessionRefresh: () => Promise<number>;
  onBindEmail: (email: string) => Promise<{ ok: boolean; error?: string }>;
}

export function WhopCheckoutModal({
  isOpen,
  selectedPlan,
  onSelectPlan,
  session,
  onClose,
  onSessionRefresh,
  onBindEmail,
}: WhopCheckoutModalProps) {
  const [emailInput, setEmailInput] = useState(session?.customerEmail || '');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.customerEmail) {
      setEmailInput(session.customerEmail);
    }
  }, [session?.customerEmail]);

  const activePlanObj =
    PRICING_PLANS.find((p) => p.id === selectedPlan) || PRICING_PLANS[0];

  const whopPlanId =
    selectedPlan === 'pro'
      ? session?.whopPlans.pro || ''
      : session?.whopPlans.enthusiast || '';

  const userSessionId = session?.userSessionId || session?.sessionId || '';

  // Sync userSessionId & customerEmail directly into Whop Embedded Checkout metadata
  const checkoutUrl =
    whopPlanId && userSessionId
      ? `https://whop.com/checkout/${encodeURIComponent(
          whopPlanId
        )}?embed=1&metadata[userSessionId]=${encodeURIComponent(
          userSessionId
        )}&metadata[session_id]=${encodeURIComponent(userSessionId)}${
          session?.customerEmail
            ? `&email=${encodeURIComponent(session.customerEmail)}`
            : ''
        }`
      : null;

  useEffect(() => {
    if (!isOpen) return;
    const startingCredits = session?.credits ?? 0;
    const timer = window.setInterval(async () => {
      const updatedCredits = await onSessionRefresh();
      if (updatedCredits > startingCredits) {
        onClose();
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [isOpen, onClose, onSessionRefresh, session?.credits]);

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

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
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
            <div className="flex items-start justify-between gap-4 border-b border-[#222224] px-6 py-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#C8FF00]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Whop Embedded Checkout · NextWallStreet.com</span>
                </div>
                <h2
                  id="whop-checkout-title"
                  className="mt-1 font-display text-lg font-bold text-white sm:text-xl"
                >
                  Activate credits to render your 4K clip
                </h2>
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

            {/* Plan Switcher */}
            <div className="grid grid-cols-2 gap-3 border-b border-[#222224] bg-[#050505] px-6 py-3.5">
              {PRICING_PLANS.map((plan) => {
                const isSelected = plan.id === selectedPlan;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#C8FF00] bg-[#C8FF00]/10'
                        : 'border-[#222224] bg-[#111113] hover:border-zinc-500'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-100">
                        {plan.id === 'enthusiast' ? 'Enthusiast' : 'Pro / Dealer'}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#C8FF00] tabular-nums">
                        ${plan.priceUsd}/mo
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
                      {plan.creditsPerMonth} Credits ·{' '}
                      {plan.id === 'pro' ? 'Watermark-Free' : 'Subtle Badge'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Persistent Email Binding / Account Login */}
            <form
              onSubmit={handleSaveEmail}
              className="flex flex-col gap-2 border-b border-[#222224] bg-[#111113] px-6 py-3 sm:flex-row sm:items-center"
            >
              <label
                htmlFor="buyer-email-bind"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-300"
              >
                <Mail className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
                <span>Account email</span>
              </label>
              <input
                id="buyer-email-bind"
                type="email"
                placeholder="you@example.com — recover credits across devices"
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
                  ? 'Linked'
                  : emailStatus === 'saving'
                  ? 'Linking...'
                  : 'Link Email'}
              </button>
            </form>
            {emailError && (
              <p role="alert" className="bg-[#111113] px-6 pb-2 text-xs text-rose-400">
                {emailError}
              </p>
            )}

            {/* Embedded Whop Checkout Frame or Setup Info */}
            <div className="overflow-y-auto px-6 py-5">
              {checkoutUrl ? (
                <div className="overflow-hidden rounded-xl border border-[#222224] bg-[#0e0e12]">
                  <iframe
                    src={checkoutUrl}
                    title={`Whop Checkout for ${activePlanObj.name}`}
                    className="h-[440px] w-full border-0"
                    allow="payment *"
                  />
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-[#222224] bg-[#111113] p-5">
                  <div className="flex items-start justify-between gap-4 border-b border-[#222224] pb-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">
                        {activePlanObj.name}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-400">
                        Instant delivery · Cancel anytime in 1 click · No free trial
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-2xl font-extrabold text-white tabular-nums">
                        ${activePlanObj.priceUsd}
                      </div>
                      <div className="font-mono text-[11px] font-semibold text-[#C8FF00] tabular-nums">
                        +{activePlanObj.creditsPerMonth} credits
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-2 text-xs text-zinc-200">
                    {activePlanObj.features.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check
                          className="h-3.5 w-3.5 text-[#C8FF00] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/[0.06] p-3.5 text-xs text-zinc-200 space-y-1.5">
                    <p className="font-semibold text-[#C8FF00]">
                      Whop embedded checkout is ready to connect
                    </p>
                    <p className="text-zinc-300 leading-relaxed">
                      Set{' '}
                      <code className="font-mono text-[11px] text-[#C8FF00]">
                        VITE_WHOP_PLAN_ENTHUSIAST
                      </code>
                      ,{' '}
                      <code className="font-mono text-[11px] text-[#C8FF00]">
                        VITE_WHOP_PLAN_PRO
                      </code>
                      , and{' '}
                      <code className="font-mono text-[11px] text-[#C8FF00]">
                        WHOP_WEBHOOK_SECRET
                      </code>{' '}
                      in environment settings. Checkout automatically syncs your{' '}
                      <code className="font-mono text-[11px]">userSessionId</code> so{' '}
                      <code className="font-mono text-[11px]">/api/webhooks/whop</code> credits
                      the exact buyer upon payment.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-zinc-500">
                    <span className="truncate">
                      userSessionId: {userSessionId || 'initializing'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#C8FF00]/90">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Metadata Synced
                    </span>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
