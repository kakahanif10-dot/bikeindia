import { useState } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { CREDIT_BREAKDOWN_ROWS, FAQ_ITEMS, PRICING_PLANS } from '../data/presets';
import type { PlanId } from '../types';

interface PricingSectionProps {
  onSelectPlan: (planId: PlanId) => void;
  onStartCreating: () => void;
}

const THREE_STEPS = [
  {
    step: '01',
    title: 'Upload a raw 4–10s clip',
    body: 'Drop vertical or horizontal footage of your car, open-top cabriolet, or moving Harley-Davidson cruiser straight from your phone.',
  },
  {
    step: '02',
    title: 'Pick any of 18 universes',
    body: 'Choose iconic anime landmarks, Route 66 sunset, coastal highway fog, Arctic ice, or Monaco F1 with calibrated real-world lighting.',
  },
  {
    step: '03',
    title: 'Export your locked 4K MP4',
    body: 'Your exact paint, rims, chrome exhaust, saddlebags, and rider stay frozen while the world swaps seamlessly around your vehicle.',
  },
];

export function PricingSection({ onSelectPlan, onStartCreating }: PricingSectionProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="border-t border-[#222224] bg-[#050505]">
      {/* 3-Step Guide */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
            Simple Workflow
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-chrome sm:text-3xl">
            THREE STEPS TO A NEW UNIVERSE
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {THREE_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-[#222224] bg-[#111113] p-6"
            >
              <span className="font-mono text-xs font-bold text-[#C8FF00]">
                {item.step}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Strict 2-Plan Pricing Section */}
      <section
        id="pricing"
        className="mx-auto max-w-[1200px] border-t border-[#222224] px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
            Transparent USD Billing · No Free Trial
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-chrome sm:text-4xl">
            CHOOSE YOUR CREDIT PLAN
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            Browsing demos and scrubbing showcases is always free. Unlock 4K Video-to-Video
            rendering with monthly credits—cancel anytime in one click.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
          {PRICING_PLANS.map((plan) => {
            const isPopular = Boolean(plan.popular);
            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl p-[1px] ${
                  isPopular ? 'shimmer-border-lime' : 'bg-[#222224]'
                }`}
              >
                <div className="flex h-full flex-col justify-between rounded-[15px] bg-[#111113] p-7 sm:p-8">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-white">
                        {plan.name}
                      </h3>
                      {isPopular && (
                        <span className="rounded-md bg-[#C8FF00] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#050505] whitespace-nowrap">
                          Most Popular
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-sm text-zinc-400">{plan.audience}</p>

                    <div className="mt-6 flex items-baseline gap-2 border-b border-[#222224] pb-6">
                      <span className="font-display text-4xl font-extrabold text-white tabular-nums sm:text-5xl">
                        ${plan.priceUsd}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">USD / month</span>
                      <span className="ml-auto font-mono text-xs font-semibold text-[#C8FF00] tabular-nums">
                        {plan.creditsPerMonth} credits
                      </span>
                    </div>

                    <ul className="mt-6 space-y-3 text-sm text-zinc-200">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#C8FF00]"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-md px-5 py-3.5 text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                      isPopular
                        ? 'bg-[#C8FF00] text-[#050505] hover:bg-[#d8ff40]'
                        : 'border border-[#38383d] bg-[#1a1a1d] text-white hover:border-[#C8FF00] hover:text-[#C8FF00]'
                    }`}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* How Credits Work Table */}
        <div className="mt-14 overflow-hidden rounded-2xl border border-[#222224] bg-[#111113]">
          <div className="border-b border-[#222224] px-6 py-4">
            <h3 className="font-display text-base font-bold text-white">
              How credits work
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Simple flat rate — 1 credit renders 1 complete geometry-locked 4K MP4 clip.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#222224] bg-[#0b0b0d] font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="px-6 py-3 font-medium">Render Workflow</th>
                  <th className="px-6 py-3 font-medium">Supported Vehicles</th>
                  <th className="px-6 py-3 font-medium">Cost</th>
                  <th className="px-6 py-3 font-medium">Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222224]">
                {CREDIT_BREAKDOWN_ROWS.map((row) => (
                  <tr key={row.action} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5 font-medium text-zinc-100">{row.action}</td>
                    <td className="px-6 py-3.5 text-zinc-400">{row.vehicle}</td>
                    <td className="px-6 py-3.5 font-mono font-semibold text-[#C8FF00] tabular-nums">
                      {row.credits}
                    </td>
                    <td className="px-6 py-3.5 text-zinc-300">{row.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="mt-16">
          <h3 className="text-center font-display text-2xl font-bold text-chrome">
            FREQUENTLY ASKED
          </h3>
          <div className="mx-auto mt-8 max-w-3xl divide-y divide-[#222224] rounded-2xl border border-[#222224] bg-[#111113]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-sm font-semibold text-zinc-100 hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#C8FF00]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="px-6 pb-5 text-sm leading-relaxed text-zinc-400">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full-Width Bottom CTA Banner */}
      <section className="border-t border-[#222224] bg-[#0b0b0d]">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-6 px-4 py-16 text-center sm:px-6 lg:flex-row lg:px-8 lg:text-left">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
              Ready in minutes
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-chrome sm:text-4xl">
              YOUR NEXT POST STARTS HERE.
            </h2>
          </div>
          <button
            type="button"
            onClick={onStartCreating}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-7 py-4 text-sm font-bold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] transition-colors cursor-pointer"
          >
            <span>Start Creating</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
