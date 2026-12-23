import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Download } from 'lucide-react';
import { CREDIT_BREAKDOWN_ROWS, FAQ_ITEMS, PRICING_PLANS } from '../data/presets';
import type { PlanId } from '../types';
import { LoopingVideo } from './LoopingVideo';
import desertTwilightCta from '../assets/images/desert_twilight_cta_1798001323389.jpg';

interface PricingSectionProps {
  onSelectPlan: (planId: PlanId) => void;
  onStartCreating: () => void;
}

const HOW_IT_WORKS_OPTIONS = [
  {
    id: 'place-sunset',
    label: 'Place',
    image: '/assets/aistudio/image_46857bb6.png',
    alt: 'Sunset beach location option',
  },
  {
    id: 'place-arctic',
    label: 'Place',
    image: '/assets/aistudio/image_e439fb7f.png',
    alt: 'Frozen mountain lake location option',
  },
  {
    id: 'rider-avatar',
    label: 'Rider',
    image: '/assets/aistudio/image_2ffb7958.png',
    alt: 'Character rider swap option',
  },
  {
    id: 'weather-snow',
    label: 'Weather',
    image: '/assets/aistudio/image_ea3d0f52.png',
    alt: 'Falling snow weather option',
  },
] as const;

export function PricingSection({ onSelectPlan, onStartCreating }: PricingSectionProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [selectedChangeId, setSelectedChangeId] = useState<string>(HOW_IT_WORKS_OPTIONS[0].id);

  return (
    <div className="border-t border-[#222224] bg-[#050505]">
      {/* How It Works — 3 Visual Steps */}
      <section
        id="how-it-works"
        className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24"
      >
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-chrome sm:text-4xl">
            How it works
          </h2>
          <p className="mt-2.5 text-sm text-zinc-400 sm:text-base">
            Three steps. Your first video in minutes.
          </p>
        </div>

        <div className="relative mt-14">
          {/* Horizontal lime connector line linking Step 1, Step 2, and Step 3 on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-[198px] hidden h-px bg-gradient-to-r from-[#C8FF00]/70 via-[#C8FF00]/55 to-[#C8FF00]/70 md:block lg:top-[214px]"
          />

          <div className="relative z-10 grid grid-cols-1 items-start gap-12 md:grid-cols-3 md:gap-8 lg:gap-12">
            {/* Step 1: Add your clip */}
            <div className="flex flex-col items-center text-center">
              <div className="relative w-full max-w-[210px] overflow-hidden rounded-[26px] border border-[#2a2a2e] bg-[#0b0b0e] shadow-[0_24px_60px_rgba(0,0,0,0.8)] lg:max-w-[228px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden">
                  <LoopingVideo
                    src="/assets/aistudio/ride-before__1__e605d2ea.mp4"
                    fallbackSrc="/demos/fast/sunset-before.mp4"
                    ariaLabel="Original raw clip of dirt bike wheelie on cloudy road"
                    className="h-full w-full object-cover"
                  />
                  <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                    Your clip
                  </span>
                </div>
              </div>

              <span className="mt-7 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                Step 1
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-white sm:text-xl">
                Add your clip
              </h3>
              <p className="mt-2 max-w-[280px] text-sm leading-relaxed text-zinc-400">
                A 4–30 second phone video of your bike or vehicle. Parked, riding or driving.
              </p>
            </div>

            {/* Step 2: Pick what to change */}
            <div className="flex flex-col items-center text-center">
              <div className="flex w-full max-w-[240px] flex-col justify-between rounded-[26px] border border-[#222224] bg-[#111113] p-4 text-left shadow-[0_24px_60px_rgba(0,0,0,0.8)] md:min-h-[373px] lg:min-h-[405px] lg:max-w-[258px]">
                <p className="text-xs font-semibold text-zinc-100">Pick a change</p>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {HOW_IT_WORKS_OPTIONS.map((option) => {
                    const isSelected = selectedChangeId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedChangeId(option.id)}
                        aria-pressed={isSelected}
                        className="group text-left focus:outline-none cursor-pointer"
                      >
                        <div
                          className={`relative aspect-[4/5] w-full overflow-hidden rounded-xl border transition-all ${
                            isSelected
                              ? 'border-[#C8FF00] ring-1 ring-[#C8FF00]/60 shadow-[0_0_18px_rgba(200,255,0,0.18)]'
                              : 'border-[#2a2a2e] group-hover:border-zinc-500'
                          }`}
                        >
                          <img
                            src={option.image}
                            alt={option.alt}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="absolute right-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#C8FF00] text-[#050505] shadow"
                            >
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span
                          className={`mt-1.5 block text-[11px] font-semibold ${
                            isSelected ? 'text-[#C8FF00]' : 'text-zinc-300'
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onStartCreating}
                  className="mt-4 w-full rounded-lg bg-[#C8FF00] py-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-[#050505] transition-colors hover:bg-[#d8ff40] cursor-pointer"
                >
                  Make it
                </button>
              </div>

              <span className="mt-7 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                Step 2
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-white sm:text-xl">
                Pick what to change
              </h3>
              <p className="mt-2 max-w-[290px] text-sm leading-relaxed text-zinc-400">
                A new place, a new bike, a new rider, or the light and weather. No prompt needed.
              </p>
            </div>

            {/* Step 3: Get your video */}
            <div className="flex flex-col items-center text-center">
              <div className="relative w-full max-w-[210px] overflow-hidden rounded-[26px] border border-[#C8FF00]/65 bg-[#0b0b0e] shadow-[0_0_42px_rgba(200,255,0,0.18),0_24px_60px_rgba(0,0,0,0.8)] lg:max-w-[228px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden">
                  <LoopingVideo
                    src="/assets/aistudio/ride-after__1__5eb770c8.mp4"
                    fallbackSrc="/demos/fast/sunset-after.mp4"
                    ariaLabel="Transformed dirt bike wheelie video at sunset beach"
                    className="h-full w-full object-cover"
                  />
                  <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-[#C8FF00] px-2.5 py-1 text-[11px] font-bold text-[#050505]">
                    NextWallStreet
                  </span>
                  <a
                    href="/assets/aistudio/ride-after__1__5eb770c8.mp4"
                    download="nextwallstreet-result.mp4"
                    className="absolute bottom-3.5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[11px] font-bold text-[#050505] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-colors hover:bg-[#C8FF00] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
                    <span>Download</span>
                  </a>
                </div>
              </div>

              <span className="mt-7 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                Step 3
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-white sm:text-xl">
                Get your video
              </h3>
              <p className="mt-2 max-w-[290px] text-sm leading-relaxed text-zinc-400">
                Usually ready in 5–15 minutes. We email you when it&apos;s done. Download it and post.
              </p>
            </div>
          </div>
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

      {/* Full-Width Cinematic Bottom CTA Banner matching RideFX reference with rotating light beams */}
      <section className="mx-auto max-w-[1400px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pb-24">
        <div className="rotating-beam-card-ring relative rounded-[18px] p-[1.5px] shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
          <div className="relative overflow-hidden rounded-[16.5px] bg-[#0a1324]">
            <img
              src={desertTwilightCta}
              alt="Empty desert twilight highway with red electric dirt bike silhouette"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-[50%_58%] brightness-[1.18] contrast-[1.06] saturate-[1.18]"
            />

            {/* Minimal atmospheric veil preserving the cobalt starry sky, glowing sunset band & red dirt bike */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b1b3a]/15 via-transparent to-[#050608]/25"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_42%_at_50%_58%,rgba(0,0,0,0.22)_0%,transparent_100%)]"
            />

            <div className="relative z-10 flex min-h-[360px] flex-col items-center justify-center px-4 py-16 text-center sm:min-h-[430px] sm:px-8 sm:py-20 lg:min-h-[490px] lg:py-24">
              {/* Screen-reader accessible heading paired with liquid-chrome extended SVG emblem */}
              <h2 className="sr-only">YOUR NEXT POST STARTS HERE.</h2>
              <div
                aria-hidden="true"
                className="relative w-full max-w-[1040px] select-none"
              >
                <svg
                  viewBox="0 0 1120 205"
                  className="mx-auto block h-auto w-full overflow-visible drop-shadow-[0_10px_28px_rgba(0,0,0,0.62)]"
                  role="presentation"
                >
                  <defs>
                    {/* Authentic horizon-reflected metallic chrome fill inside the letters */}
                    <linearGradient id="nwsChromeFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#eef4ff" stopOpacity="0.95" />
                      <stop offset="22%" stopColor="#9fb0c8" stopOpacity="0.72" />
                      <stop offset="44%" stopColor="#1c2432" stopOpacity="0.88" />
                      <stop offset="50%" stopColor="#070a10" stopOpacity="0.96" />
                      <stop offset="57%" stopColor="#e5e9f0" stopOpacity="0.92" />
                      <stop offset="76%" stopColor="#828d9d" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#15181f" stopOpacity="0.92" />
                    </linearGradient>

                    {/* Razor-sharp brushed silver-white bevel edge stroke */}
                    <linearGradient id="nwsChromeStroke" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="28%" stopColor="#d8e0eb" />
                      <stop offset="48%" stopColor="#262f3d" />
                      <stop offset="55%" stopColor="#ffffff" />
                      <stop offset="82%" stopColor="#c9d1dc" />
                      <stop offset="100%" stopColor="#f5f8fc" />
                    </linearGradient>

                    {/* Gentle sweeping specular sheen across the chrome letters */}
                    <linearGradient id="nwsChromeSheen" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="44%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="50%" stopColor="#ffffff" stopOpacity="0.65" />
                      <stop offset="56%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      <animateTransform
                        attributeName="gradientTransform"
                        type="translate"
                        from="-1 0"
                        to="1 0"
                        dur="5.5s"
                        repeatCount="indefinite"
                      />
                    </linearGradient>

                    {/* Soft circular lens-flare glow behind the top-left star on Y */}
                    <radialGradient id="nwsFlareGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="28%" stopColor="#e6f2ff" stopOpacity="0.72" />
                      <stop offset="65%" stopColor="#b8d4ff" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <g
                    transform="translate(560, 0) scale(1.24, 0.96) translate(-560, 0)"
                    style={{
                      fontFamily: '"Michroma", "Unbounded", system-ui, sans-serif',
                    }}
                    fontSize="54"
                    fontWeight="400"
                    textAnchor="middle"
                    letterSpacing="4.5"
                  >
                    {/* Base dark outline for crisp 3D depth over sky */}
                    <text
                      x="560"
                      y="76"
                      fill="none"
                      stroke="rgba(0,0,0,0.65)"
                      strokeWidth="5"
                      strokeLinejoin="round"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="none"
                      stroke="rgba(0,0,0,0.65)"
                      strokeWidth="5"
                      strokeLinejoin="round"
                    >
                      STARTS HERE.
                    </text>

                    {/* Liquid chrome fill + crisp silver rim */}
                    <text
                      x="560"
                      y="76"
                      fill="url(#nwsChromeFill)"
                      stroke="url(#nwsChromeStroke)"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                      paintOrder="fill stroke"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="url(#nwsChromeFill)"
                      stroke="url(#nwsChromeStroke)"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                      paintOrder="fill stroke"
                    >
                      STARTS HERE.
                    </text>

                    {/* Animated specular glint sweeping horizontally across the chrome */}
                    <text
                      x="560"
                      y="76"
                      fill="url(#nwsChromeSheen)"
                      stroke="none"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="url(#nwsChromeSheen)"
                      stroke="none"
                    >
                      STARTS HERE.
                    </text>
                  </g>

                  {/* Signature white lens-flare star sparkle perched directly on the top-left tip of Y */}
                  <g transform="translate(106, 30)">
                    <g className="chrome-glint">
                      <circle cx="0" cy="0" r="24" fill="url(#nwsFlareGlow)" />
                      <path
                        d="M0,-20 L2.2,-2.2 L20,0 L2.2,2.2 L0,20 L-2.2,2.2 L-20,0 L-2.2,-2.2 Z"
                        fill="#ffffff"
                      />
                      <path
                        d="M0,-11 L1.1,-1.1 L11,0 L1.1,1.1 L0,11 L-1.1,1.1 L-11,0 L-1.1,-1.1 Z"
                        fill="#ffffff"
                        transform="rotate(45)"
                        opacity="0.82"
                      />
                    </g>
                  </g>
                </svg>
              </div>

              <p className="mt-4 max-w-xl text-[15px] font-medium text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] sm:mt-5 sm:text-[17px]">
                Plans from $19/month. Upload your first clip in under a minute.
              </p>

              {/* Vibrant electric lime CTA with soft asphalt underglow & seam-free rotating rim beam */}
              <div className="rotating-beam-btn-ring mt-8 inline-flex rounded-[12px] p-[2px] shadow-[0_14px_52px_rgba(200,255,0,0.52),0_0_26px_rgba(200,255,0,0.34)] sm:mt-9">
                <button
                  type="button"
                  onClick={onStartCreating}
                  className="inline-flex items-center justify-center gap-2.5 rounded-[10px] bg-[#C8FF00] px-9 py-4 text-[13px] font-extrabold uppercase tracking-[0.08em] text-[#050505] shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] hover:bg-[#d8ff40] transition-colors cursor-pointer whitespace-nowrap sm:px-10 sm:py-[18px] sm:text-sm"
                >
                  <span>Start Creating</span>
                  <ArrowRight className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
