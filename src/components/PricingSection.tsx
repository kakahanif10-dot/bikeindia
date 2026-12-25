import { useState } from 'react';
import { ArrowRight, Check, Download, Minus, Plus } from 'lucide-react';
import { PRICING_PLANS } from '../data/presets';
import type { PlanId } from '../types';
import { ChromeText } from './ChromeText';
import { LoopingVideo } from './LoopingVideo';
import desertTwilightCta from '../assets/images/desert_twilight_cta_1798001323389.jpg';
import { PLAN_ID_TO_WHOP_KEY, type WhopProductKey } from '../../lib/whop';

interface PricingSectionProps {
  onSelectPlan: (planId: PlanId) => void;
  onSelectProduct?: (productKey: WhopProductKey) => void;
  onPrewarmProduct?: (productKey: WhopProductKey) => void;
  onStartCreating: () => void;
  /** When true, renders the dedicated /pricing view matching the mobile recording (00:47–00:54) */
  standalonePricing?: boolean;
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

interface RideFxPlanCard {
  id: PlanId;
  tierLabel: string;
  popular?: boolean;
  oldPrice: number;
  price: number;
  badge: string;
  priceNote: string;
  audience: string;
  hdVideos: number;
  carChaseMax: number;
  lightWeatherMax: number;
  monthlyCredits: number;
  extraFeature?: string;
}

const RIDEFX_PLAN_CARDS: RideFxPlanCard[] = [
  {
    id: 'enthusiast',
    tierLabel: 'RIDER',
    popular: true,
    oldPrice: 1299,
    price: 999,
    badge: 'HOLIDAY SPECIAL · 23% OFF',
    priceNote: 'Was ₹1,299 for 30 days',
    audience: 'For riders testing the waters.',
    hdVideos: 5,
    carChaseMax: 3,
    lightWeatherMax: 3,
    monthlyCredits: 100,
  },
  {
    id: 'basic',
    tierLabel: 'BASIC',
    oldPrice: 3499,
    price: 2899,
    badge: 'SAVE 17%',
    priceNote: 'The same credits cost ₹3,499 in credit packs',
    audience: 'For riders posting every week.',
    hdVideos: 11,
    carChaseMax: 8,
    lightWeatherMax: 8,
    monthlyCredits: 220,
  },
  {
    id: 'pro',
    tierLabel: 'CREATOR',
    oldPrice: 7699,
    price: 5899,
    badge: 'SAVE 23%',
    priceNote: 'The same credits cost ₹7,699 in credit packs',
    audience: 'For creators and business owners.',
    hdVideos: 25,
    carChaseMax: 18,
    lightWeatherMax: 18,
    monthlyCredits: 600,
    extraFeature: 'Early access to new tools',
  },
];

const CREDIT_PACKS = [
  {
    id: 'pack-60',
    credits: 60,
    price: 849,
    hdRange: '2–3 videos',
    fullHdRange: '1 video',
    bestValue: false,
    targetPlan: 'enthusiast' as PlanId,
  },
  {
    id: 'pack-130',
    credits: 130,
    price: 1699,
    hdRange: '4–5 videos',
    fullHdRange: '2–3 videos',
    bestValue: false,
    targetPlan: 'basic' as PlanId,
  },
  {
    id: 'pack-230',
    credits: 230,
    price: 2999,
    hdRange: '7–10 videos',
    fullHdRange: '3–5 videos',
    bestValue: true,
    targetPlan: 'pro' as PlanId,
  },
];

const RIDEFX_FAQS = [
  {
    q: 'What clips work best?',
    a: 'A 4–30 second phone video of your bike or vehicle—parked, riding, or driving—with clear lighting and steady framing.',
  },
  {
    q: 'What photo do I upload?',
    a: 'When swapping a bike or rider, upload a clear photo showing the new bike or character from a clean angle with good lighting.',
  },
  {
    q: 'Do I have to write a prompt?',
    a: 'No. Pick a place, bike, rider, chase car, or light and weather look. No prompt needed.',
  },
  {
    q: 'How do credits work?',
    a: 'Each tool uses credits for every second of video, so longer videos use more. Up to 15 seconds is 3 credits/sec in HD (6 credits/sec Full HD), 16–30 seconds is 10 credits/sec in HD (24 credits/sec Full HD), Car Chase is 4 credits/sec, Lighting & Weather is 4 credits/sec plus 1 per video, and Image Generator is 1 credit per picture.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Failed renders are refunded automatically back to your credit balance. All passes and credit packs are one-time payments with no auto-renewal.',
  },
  {
    q: 'Can I post my videos commercially?',
    a: 'Yes. All plans include watermark-free exports you can post and use commercially.',
  },
];

export function PricingSection({
  onSelectPlan,
  onSelectProduct,
  onPrewarmProduct,
  onStartCreating,
  standalonePricing = false,
}: PricingSectionProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [selectedChangeId, setSelectedChangeId] = useState<string>(HOW_IT_WORKS_OPTIONS[0].id);

  // Reference PRICING_PLANS so data export stays linked
  void PRICING_PLANS;

  return (
    <div className={`${standalonePricing ? '' : 'border-t border-[#1c1c1f] '}bg-[#050505]`}>
      {/* HOW IT WORKS — 3 Visual Steps */}
      {!standalonePricing && (
      <section
        id="how-it-works"
        className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24"
      >
        <div className="max-w-2xl">
          <h2 className="text-[36px] leading-none sm:text-[54px] lg:text-[66px]">
            <ChromeText
              text="HOW IT WORKS"
              chromeWeight="hero"
              withGlint
              stretchX={1.28}
              stretchY={1.02}
              letterSpacing={4.2}
              wordSpacing={18}
              fontSize={52}
              viewBoxWidth={840}
              viewBoxHeight={78}
              glintX={20}
              glintY={21}
              glintScale={0.84}
            />
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Three steps. Your first video in minutes.
          </p>
        </div>

        {/* Mobile-only vertical numbered timeline matching the recording (00:14–00:19) */}
        <div className="relative mt-10 md:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 left-[17px] top-4 w-px bg-[#2a2a2e]"
          />

          <div className="space-y-10">
            {/* Step 1 */}
            <div className="relative flex items-start gap-4">
              <span
                aria-hidden="true"
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#3a3a3e] bg-[#0b0b0d] font-mono text-xs font-bold text-white"
              >
                1
              </span>
              <div className="min-w-0 flex-1 text-left">
                <div className="relative w-full max-w-[215px] overflow-hidden rounded-[22px] border border-[#2a2a2e] bg-[#0b0b0e] shadow-[0_18px_46px_rgba(0,0,0,0.8)]">
                  <div className="relative aspect-[9/16] w-full overflow-hidden">
                    <LoopingVideo
                      src="/assets/aistudio/ride-before__1__e605d2ea.mp4"
                      fallbackSrc="/demos/fast/sunset-before.mp4"
                      playOnHover
                      ariaLabel="Original raw clip"
                      className="h-full w-full object-cover"
                    />
                    <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      Your clip
                    </span>
                  </div>
                </div>
                <span className="mt-4 block font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                  Step 1
                </span>
                <h3 className="mt-1 font-display text-lg font-bold text-white">
                  Add your clip
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-400">
                  A 4–30 second phone video of your bike or vehicle. Parked, riding or driving.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative flex items-start gap-4">
              <span
                aria-hidden="true"
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#3a3a3e] bg-[#0b0b0d] font-mono text-xs font-bold text-white"
              >
                2
              </span>
              <div className="min-w-0 flex-1 text-left">
                <div className="flex w-full max-w-[235px] flex-col justify-between rounded-[22px] border border-[#222224] bg-[#111113] p-3.5 text-left shadow-[0_18px_46px_rgba(0,0,0,0.8)]">
                  <p className="text-xs font-semibold text-zinc-100">Pick a change</p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {HOW_IT_WORKS_OPTIONS.map((option) => {
                      const isSelected = selectedChangeId === option.id;
                      return (
                        <button
                          key={`mobile-${option.id}`}
                          type="button"
                          onClick={() => setSelectedChangeId(option.id)}
                          aria-pressed={isSelected}
                          className="group text-left focus:outline-none cursor-pointer"
                        >
                          <div
                            className={`relative aspect-[4/5] w-full overflow-hidden rounded-xl border transition-all ${
                              isSelected
                                ? 'border-[#C8FF00] ring-1 ring-[#C8FF00]/60 shadow-[0_0_16px_rgba(200,255,0,0.18)]'
                                : 'border-[#2a2a2e]'
                            }`}
                          >
                            <img
                              src={option.image}
                              alt={option.alt}
                              loading="lazy"
                              className="h-full w-full object-cover media-hdr"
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
                            className={`mt-1 block text-[10.5px] font-semibold ${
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
                    className="btn-lime-glow relative z-50 mt-3.5 w-full rounded-lg py-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-[#050505] transition-all cursor-pointer"
                  >
                    Make it
                  </button>
                </div>

                <span className="mt-4 block font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                  Step 2
                </span>
                <h3 className="mt-1 font-display text-lg font-bold text-white">
                  Pick what to change
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-400">
                  A new place, a new bike, a new rider, or the light and weather. No prompt needed.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative flex items-start gap-4">
              <span
                aria-hidden="true"
                className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#3a3a3e] bg-[#0b0b0d] font-mono text-xs font-bold text-white"
              >
                3
              </span>
              <div className="min-w-0 flex-1 text-left">
                <div className="relative w-full max-w-[215px] overflow-hidden rounded-[22px] border border-[#C8FF00]/65 bg-[#0b0b0e] shadow-[0_0_32px_rgba(200,255,0,0.16),0_18px_46px_rgba(0,0,0,0.8)]">
                  <div className="relative aspect-[9/16] w-full overflow-hidden">
                    <LoopingVideo
                      src="/assets/aistudio/ride-after__1__5eb770c8.mp4"
                      fallbackSrc="/demos/fast/sunset-after.mp4"
                      playOnHover
                      ariaLabel="NextWallStreet result video"
                      className="h-full w-full object-cover"
                    />
                    <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-[#C8FF00] px-2.5 py-1 text-[11px] font-bold text-[#050505]">
                      NextWallStreet
                    </span>
                    <a
                      href="/assets/aistudio/ride-after__1__5eb770c8.mp4"
                      download="nextwallstreet-result.mp4"
                      className="absolute bottom-3 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[11px] font-bold text-[#050505] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-colors hover:bg-[#C8FF00] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
                      <span>Download</span>
                    </a>
                  </div>
                </div>
                <span className="mt-4 block font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[#C8FF00]">
                  Step 3
                </span>
                <h3 className="mt-1 font-display text-lg font-bold text-white">
                  Get your video
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-400">
                  Usually ready in 5–15 minutes. We email you when it&apos;s done. Download it and post.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop 3-column horizontal timeline (md+ / Windows — 100% unchanged) */}
        <div className="relative mt-14 hidden md:block">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-[198px] hidden h-px bg-gradient-to-r from-[#C8FF00]/70 via-[#C8FF00]/55 to-[#C8FF00]/70 md:block lg:top-[214px]"
          />

          <div className="relative z-10 grid grid-cols-1 items-start gap-12 md:grid-cols-3 md:gap-8 lg:gap-12">
            {/* Step 1 */}
            <div className="flex flex-col items-center text-center">
              <div className="relative w-full max-w-[210px] overflow-hidden rounded-[26px] border border-[#2a2a2e] bg-[#0b0b0e] shadow-[0_24px_60px_rgba(0,0,0,0.8)] lg:max-w-[228px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden">
                  <LoopingVideo
                    src="/assets/aistudio/ride-before__1__e605d2ea.mp4"
                    fallbackSrc="/demos/fast/sunset-before.mp4"
                    playOnHover
                    ariaLabel="Original raw clip"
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

            {/* Step 2 */}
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
                            className="h-full w-full object-cover media-hdr transition-transform duration-300 group-hover:scale-105"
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
                  className="btn-lime-glow relative z-50 mt-4 w-full rounded-lg py-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-[#050505] transition-all cursor-pointer"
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

            {/* Step 3 */}
            <div className="flex flex-col items-center text-center">
              <div className="relative w-full max-w-[210px] overflow-hidden rounded-[26px] border border-[#C8FF00]/65 bg-[#0b0b0e] shadow-[0_0_42px_rgba(200,255,0,0.18),0_24px_60px_rgba(0,0,0,0.8)] lg:max-w-[228px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden">
                  <LoopingVideo
                    src="/assets/aistudio/ride-after__1__5eb770c8.mp4"
                    fallbackSrc="/demos/fast/sunset-after.mp4"
                    playOnHover
                    ariaLabel="NextWallStreet result video"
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
      )}

      {/* PRICING — Exact 3 NextWallStreet Plans + Holiday Special Banner */}
      <section
        id="pricing"
        className={`mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8 ${
          standalonePricing
            ? 'pb-16 pt-10 lg:pb-24 lg:pt-16'
            : 'border-t border-[#1c1c1f] py-12 sm:py-16 lg:py-24'
        }`}
      >
        {standalonePricing ? (
          <div className="mx-auto max-w-2xl text-center">
            <p className="inline-flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
              <span>Pricing</span>
            </p>
            <h1 className="mt-3 flex flex-col items-center gap-2 text-[46px] leading-none sm:text-[68px] lg:text-[80px]">
              <ChromeText
                text="PICK"
                chromeWeight="hero"
                withGlint={false}
                align="center"
                stretchX={1.32}
                stretchY={1.02}
                letterSpacing={4.6}
                wordSpacing={14}
                fontSize={52}
                viewBoxWidth={320}
                viewBoxHeight={78}
              />
              <ChromeText
                text="YOUR PLAN."
                chromeWeight="hero"
                withGlint={false}
                align="center"
                stretchX={1.3}
                stretchY={1.02}
                letterSpacing={4.4}
                wordSpacing={18}
                fontSize={52}
                viewBoxWidth={720}
                viewBoxHeight={78}
              />
            </h1>
            <p className="mx-auto mt-4 max-w-md text-[13px] leading-relaxed text-zinc-400 sm:text-sm">
              Every plan includes every tool: Background Swap, Bike Swap, Character Swap, Lighting &amp; Weather, Car Chase and the Image Generator. Longer videos use more credits, and failed renders are refunded automatically.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="flex justify-center text-[44px] leading-none sm:text-[62px] lg:text-[72px]">
              <ChromeText
                text="PRICING"
                chromeWeight="hero"
                withGlint={false}
                align="center"
                stretchX={1.32}
                stretchY={1.02}
                letterSpacing={4.6}
                wordSpacing={14}
                fontSize={52}
                viewBoxWidth={520}
                viewBoxHeight={78}
              />
            </h2>
            <p className="mt-2.5 text-sm text-zinc-400">
              One-time passes from ₹999. Supports UPI &amp; Cards. No auto-renewal.
            </p>
          </div>
        )}

        {/* Holiday Special Banner */}
        <div className="mx-auto mt-8 flex max-w-[920px] flex-wrap items-center justify-center gap-3 rounded-xl border border-[#C8FF00]/25 bg-[#0e1107] px-5 py-3 text-center text-xs sm:text-[13px]">
          <span className="rounded bg-[#C8FF00] px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#050505]">
            Holiday Special
          </span>
          <p className="text-zinc-300">
            <strong className="font-semibold text-white">Rider is now ₹999 for 30 days,</strong>{' '}
            down from ₹1,299. One-time pass, every tool included.
          </p>
        </div>

        {/* 3-Column Plan Cards */}
        <div className="mt-10 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
          {RIDEFX_PLAN_CARDS.map((plan) => {
            const isPopular = Boolean(plan.popular);
            return (
              <div
                key={plan.id}
                className={`relative flex h-full flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                  isPopular
                    ? 'border-[#C8FF00]/70 bg-[#0b0d07] shadow-[0_0_48px_rgba(200,255,0,0.08)]'
                    : 'border-[#222224] bg-[#0b0b0d]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300">
                      {plan.tierLabel}
                    </span>
                    {isPopular && (
                      <span className="rounded-full bg-[#C8FF00] px-2.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#050505]">
                        Most Popular
                      </span>
                    )}
                  </div>

                  {/* Price row */}
                  <div className="mt-4 flex items-baseline gap-2.5">
                    <span className="font-display text-2xl font-bold text-[#95a846] line-through tabular-nums sm:text-[26px]">
                      ₹{plan.oldPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="font-display text-4xl font-extrabold text-white tabular-nums sm:text-[42px]">
                      ₹{plan.price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-zinc-400">/ 30 days</span>
                  </div>

                  <div className="mt-3">
                    <span className="inline-block rounded bg-[#C8FF00]/90 px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#050505]">
                      {plan.badge}
                    </span>
                  </div>

                  <p className="mt-2 text-[11.5px] text-zinc-500">{plan.priceNote}</p>
                  <p className="mt-3 text-xs text-zinc-300">{plan.audience}</p>

                  {/* Quota highlight */}
                  <div className="mt-6 border-t border-[#1e1e22] pt-5">
                    <p className="text-[11px] text-zinc-400">Up to</p>
                    <p className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold text-[#C8FF00] tabular-nums">
                        {plan.hdVideos}
                      </span>
                      <span className="text-sm font-bold text-white">
                        HD videos / 30 days
                      </span>
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                      8-second HD clips with Background, Bike or Character Swap
                    </p>

                    <div className="mt-3 space-y-1 text-[11.5px] text-zinc-400">
                      <div className="flex items-center justify-between">
                        <span>or Car Chase</span>
                        <span className="font-semibold text-zinc-200 tabular-nums">
                          up to {plan.carChaseMax}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>or Lighting &amp; Weather</span>
                        <span className="font-semibold text-zinc-200 tabular-nums">
                          up to {plan.lightWeatherMax}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Feature checkmarks */}
                  <ul className="mt-6 space-y-2.5 border-t border-[#1e1e22] pt-5 text-xs text-zinc-200">
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                        aria-hidden="true"
                      />
                      <span>
                        Background Swap, Bike Swap and Character Swap in HD or Full HD
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                        aria-hidden="true"
                      />
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span>Lighting &amp; Weather and Car Chase in HD</span>
                        <span className="rounded bg-[#C8FF00] px-1.5 py-0.5 font-mono text-[8.5px] font-extrabold uppercase leading-none text-[#050505]">
                          New
                        </span>
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                        aria-hidden="true"
                      />
                      <span>Image Generator</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                        aria-hidden="true"
                      />
                      <span>No watermark</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                        aria-hidden="true"
                      />
                      <span>Top up with credit packs anytime</span>
                    </li>
                    {plan.extraFeature && (
                      <li className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8FF00]"
                          aria-hidden="true"
                        />
                        <span>{plan.extraFeature}</span>
                      </li>
                    )}
                  </ul>
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onPointerEnter={() => onPrewarmProduct?.(PLAN_ID_TO_WHOP_KEY[plan.id])}
                    onTouchStart={() => onPrewarmProduct?.(PLAN_ID_TO_WHOP_KEY[plan.id])}
                    onFocus={() => onPrewarmProduct?.(PLAN_ID_TO_WHOP_KEY[plan.id])}
                    onClick={() =>
                      onSelectProduct
                        ? onSelectProduct(PLAN_ID_TO_WHOP_KEY[plan.id])
                        : onSelectPlan(plan.id)
                    }
                    className={`relative z-50 w-full rounded-lg px-5 py-3 text-xs font-extrabold uppercase tracking-[0.08em] transition-all cursor-pointer ${
                      isPopular
                        ? 'btn-lime-glow text-[#050505]'
                        : 'bg-[#f4f4f5] text-[#050505] hover:bg-[#C8FF00]'
                    }`}
                  >
                    Get Started
                  </button>
                  <p className="mt-3 text-center text-[10.5px] text-zinc-500">
                    One-time payment (Supports UPI &amp; Cards). No auto-renewal.
                  </p>
                  <p className="mt-0.5 text-center text-[10px] text-zinc-600">
                    {plan.monthlyCredits} credits · valid 30 days · longer videos use more
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* How credits work card */}
        <div className="mx-auto mt-14 max-w-[740px] rounded-2xl border border-[#222224] bg-[#0b0b0d] p-6 sm:p-8">
          <div className="text-center">
            <h3 className="font-display text-sm font-bold text-white sm:text-base">
              How credits work
            </h3>
            <p className="mt-1 text-[11.5px] text-zinc-400">
              Each tool uses credits for every second of video, so longer videos use more.
            </p>
          </div>

          <div className="mt-6">
            <p className="text-[11px] font-semibold text-zinc-200">
              Background Swap, Bike Swap and Character Swap
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#1f1f22] bg-[#08080a] p-4">
                <p className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-zinc-500">
                  Up to 15 seconds
                </p>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">HD</span>
                    <span className="font-semibold text-white tabular-nums">
                      3 credits / sec
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Full HD</span>
                    <span className="font-semibold text-white tabular-nums">
                      6 credits / sec
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#1f1f22] bg-[#08080a] p-4">
                <p className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-zinc-500">
                  16–30 seconds
                </p>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">HD</span>
                    <span className="font-semibold text-white tabular-nums">
                      10 credits / sec
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Full HD</span>
                    <span className="font-semibold text-white tabular-nums">
                      24 credits / sec
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-[11px] font-semibold text-zinc-200">Everything else</p>
            <div className="mt-2 divide-y divide-[#1a1a1d] border-t border-[#1a1a1d] text-xs">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-400">Car Chase, HD</span>
                <span className="font-semibold text-white tabular-nums">4 credits / sec</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-400">Lighting &amp; Weather, HD</span>
                <span className="font-semibold text-white tabular-nums">
                  4 credits / sec, plus 1 per video
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-400">Image Generator</span>
                <span className="font-semibold text-white tabular-nums">
                  1 credit / picture
                </span>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-zinc-500">
            Example: a 10-second HD Swap uses{' '}
            <strong className="font-semibold text-zinc-300">30 credits</strong>, and a
            10-second Car Chase uses{' '}
            <strong className="font-semibold text-zinc-300">40 credits.</strong>
          </p>
        </div>

        {/* NEED MORE CREDITS? */}
        <div className="mt-20">
          <div className="text-center">
            <h2 className="flex justify-center text-[32px] leading-none sm:text-[48px] lg:text-[58px]">
              <ChromeText
                text="NEED MORE CREDITS?"
                chromeWeight="hero"
                withGlint={false}
                align="center"
                stretchX={1.26}
                stretchY={1.02}
                letterSpacing={4}
                wordSpacing={16}
                fontSize={52}
                viewBoxWidth={1220}
                viewBoxHeight={78}
              />
            </h2>
            <p className="mt-2 text-xs text-zinc-400 sm:text-sm">
              Top up anytime with a one-time payment. Top-up credits last 90 days.
            </p>
            <p className="mx-auto mt-4 inline-block rounded-full border border-[#222224] bg-[#0b0b0d] px-4 py-1.5 text-[11px] text-zinc-400">
              Open to all signed-in users. No monthly subscription required.
            </p>
          </div>

          <div className="mx-auto mt-8 grid max-w-[1100px] grid-cols-1 gap-4 md:grid-cols-3">
            {CREDIT_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onPointerEnter={() => onPrewarmProduct?.(pack.id as WhopProductKey)}
                onTouchStart={() => onPrewarmProduct?.(pack.id as WhopProductKey)}
                onFocus={() => onPrewarmProduct?.(pack.id as WhopProductKey)}
                onClick={() =>
                  onSelectProduct
                    ? onSelectProduct(pack.id as WhopProductKey)
                    : onSelectPlan(pack.targetPlan)
                }
                className={`relative flex flex-col justify-between rounded-2xl border p-6 text-left transition-colors cursor-pointer ${
                  pack.bestValue
                    ? 'border-[#C8FF00]/65 bg-[#0c0e07] hover:border-[#C8FF00]'
                    : 'border-[#222224] bg-[#0b0b0d] hover:border-white/30'
                }`}
              >
                {pack.bestValue && (
                  <span className="absolute right-4 top-0 -translate-y-1/2 rounded-full bg-[#C8FF00] px-2.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#050505]">
                    Best Value
                  </span>
                )}

                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                        {pack.credits}
                      </p>
                      <p className="text-[11px] text-zinc-500">credits</p>
                    </div>
                    <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                      ₹{pack.price.toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="mt-5 space-y-1.5 border-t border-[#1e1e22] pt-4 text-xs">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-extrabold text-white tabular-nums">
                        {pack.hdRange}
                      </span>
                      <span className="text-[11px] text-zinc-400">in HD</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Full HD</span>
                      <span className="font-semibold text-zinc-200 tabular-nums">
                        {pack.fullHdRange}
                      </span>
                    </div>
                    <p className="pt-1 text-[10.5px] text-zinc-500">
                      Use within 90 days · No subscription required
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-center text-[10.5px] font-medium text-zinc-500">
                  Instant top-up · Valid 90 days · One-time payment
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* FAQ */}
        {!standalonePricing && (
        <div id="faq" className="mt-20">
          <h2 className="flex justify-center text-[44px] leading-none sm:text-[60px] lg:text-[70px]">
            <ChromeText
              text="FAQ"
              chromeWeight="hero"
              withGlint={false}
              align="center"
              stretchX={1.32}
              stretchY={1.02}
              letterSpacing={4.6}
              wordSpacing={14}
              fontSize={52}
              viewBoxWidth={260}
              viewBoxHeight={78}
            />
          </h2>
          <div className="mx-auto mt-8 max-w-[820px] divide-y divide-[#1e1e22] border-y border-[#1e1e22]">
            {RIDEFX_FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer sm:text-sm"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-[#C8FF00]" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-zinc-500">
            More questions? Email{' '}
            <a
              href="mailto:support@nextwallstreet.com"
              className="text-zinc-300 underline decoration-zinc-600 underline-offset-2 hover:text-white"
            >
              support@nextwallstreet.com
            </a>
          </p>
        </div>
        )}
      </section>

      {/* Bottom Cinematic CTA Banner */}
      {!standalonePricing && (
      <section className="mx-auto max-w-[1400px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pb-24">
        <div className="rotating-beam-card-ring relative rounded-[18px] p-[1.5px] shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
          <div className="relative overflow-hidden rounded-[16.5px] bg-[#0a1324]">
            <img
              src={desertTwilightCta}
              alt="Empty desert twilight highway with red electric dirt bike silhouette"
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_58%] brightness-[1.18] contrast-[1.06] saturate-[1.18]"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b1b3a]/15 via-transparent to-[#050608]/25"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_42%_at_50%_58%,rgba(0,0,0,0.22)_0%,transparent_100%)]"
            />

            <div className="relative z-10 flex min-h-[360px] flex-col items-center justify-center px-4 py-16 text-center sm:min-h-[430px] sm:px-8 sm:py-20 lg:min-h-[490px] lg:py-24">
              <h2 className="sr-only">YOUR NEXT POST STARTS HERE.</h2>
              <div
                aria-hidden="true"
                className="pointer-events-none relative w-full max-w-[1220px] select-none"
              >
                <svg
                  viewBox="0 0 1120 205"
                  className="mx-auto block h-auto w-full overflow-visible drop-shadow-[0_4px_18px_rgba(235,244,255,0.26)] drop-shadow-[0_12px_30px_rgba(0,0,0,0.58)]"
                  role="presentation"
                >
                  <defs>
                    <linearGradient id="nwsChromeOuter" x1="0%" y1="0%" x2="8%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="14%" stopColor="#f3f7fd" />
                      <stop offset="28%" stopColor="#9aa7b8" />
                      <stop offset="40%" stopColor="#1b222c" />
                      <stop offset="49%" stopColor="#ffffff" />
                      <stop offset="56%" stopColor="#cfd9e6" />
                      <stop offset="68%" stopColor="#262e3a" />
                      <stop offset="82%" stopColor="#f2f7ff" />
                      <stop offset="94%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#b4c0d0" />
                    </linearGradient>

                    <linearGradient id="nwsChromeFill" x1="0%" y1="0%" x2="18%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="16%" stopColor="#eef4fc" />
                      <stop offset="30%" stopColor="#3c4654" />
                      <stop offset="42%" stopColor="#020305" />
                      <stop offset="49%" stopColor="#ffffff" />
                      <stop offset="55%" stopColor="#d5e0ed" />
                      <stop offset="64%" stopColor="#040508" />
                      <stop offset="78%" stopColor="#2c3440" />
                      <stop offset="88%" stopColor="#f7faff" />
                      <stop offset="100%" stopColor="#a7b4c6" />
                    </linearGradient>

                    <linearGradient id="nwsChromeStroke" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="25%" stopColor="#d4e2f4" />
                      <stop offset="46%" stopColor="#2b3340" />
                      <stop offset="52%" stopColor="#ffffff" />
                      <stop offset="72%" stopColor="#4c5768" />
                      <stop offset="90%" stopColor="#f5f9ff" />
                      <stop offset="100%" stopColor="#ffffff" />
                    </linearGradient>

                    <linearGradient id="nwsChromeSheen" x1="0%" y1="0%" x2="100%" y2="16%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="45.5%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="48.8%" stopColor="#e2efff" stopOpacity="0.45" />
                      <stop offset="50%" stopColor="#ffffff" stopOpacity="0.98" />
                      <stop offset="51.2%" stopColor="#e2efff" stopOpacity="0.45" />
                      <stop offset="54.5%" stopColor="#ffffff" stopOpacity="0" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      <animateTransform
                        attributeName="gradientTransform"
                        type="translate"
                        from="-1.1 0"
                        to="1.1 0"
                        dur="4.6s"
                        repeatCount="indefinite"
                      />
                    </linearGradient>

                    <radialGradient id="nwsFlareGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="20%" stopColor="#f2f7ff" stopOpacity="0.92" />
                      <stop offset="50%" stopColor="#c4dcff" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>

                    <filter
                      id="nwsChromeBevel"
                      x="-10%"
                      y="-22%"
                      width="120%"
                      height="144%"
                      colorInterpolationFilters="sRGB"
                    >
                      <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="bumpMap" />
                      <feSpecularLighting
                        in="bumpMap"
                        surfaceScale="3.2"
                        specularConstant="1.9"
                        specularExponent="44"
                        lightingColor="#ffffff"
                        result="specTop"
                      >
                        <feDistantLight azimuth="238" elevation="56" />
                      </feSpecularLighting>
                      <feComposite in="specTop" in2="SourceAlpha" operator="in" result="specTopClip" />
                      <feSpecularLighting
                        in="bumpMap"
                        surfaceScale="2.6"
                        specularConstant="1.2"
                        specularExponent="48"
                        lightingColor="#dcecff"
                        result="specBot"
                      >
                        <feDistantLight azimuth="52" elevation="44" />
                      </feSpecularLighting>
                      <feComposite in="specBot" in2="SourceAlpha" operator="in" result="specBotClip" />
                      <feBlend in="SourceGraphic" in2="specTopClip" mode="screen" result="lit1" />
                      <feBlend in="lit1" in2="specBotClip" mode="screen" result="lit2" />
                      <feDropShadow
                        in="lit2"
                        dx="0"
                        dy="0"
                        stdDeviation="0.85"
                        floodColor="#e6f1ff"
                        floodOpacity="0.34"
                        result="rimGlow"
                      />
                      <feDropShadow
                        in="rimGlow"
                        dx="0"
                        dy="3.5"
                        stdDeviation="2.6"
                        floodColor="#000000"
                        floodOpacity="0.92"
                        result="final"
                      />
                    </filter>
                  </defs>

                  <g
                    filter="url(#nwsChromeBevel)"
                    transform="translate(560, 0) scale(1.28, 1.04) translate(-560, 0)"
                    style={{
                      fontFamily: '"Michroma", "Unbounded", system-ui, sans-serif',
                    }}
                    fontSize="54"
                    fontWeight="400"
                    textAnchor="middle"
                    letterSpacing="4.6"
                  >
                    {/* 1. Outer bold pure-white/mirror-silver sculpted bevel lip */}
                    <text
                      x="560"
                      y="76"
                      fill="none"
                      stroke="url(#nwsChromeOuter)"
                      strokeWidth="4.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="none"
                      stroke="url(#nwsChromeOuter)"
                      strokeWidth="4.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      STARTS HERE.
                    </text>

                    {/* 2. Deep jet-black hollow recessed mirror channel */}
                    <text
                      x="560"
                      y="76"
                      fill="#020305"
                      stroke="#020305"
                      strokeWidth="2.65"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="#020305"
                      stroke="#020305"
                      strokeWidth="2.65"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      STARTS HERE.
                    </text>

                    {/* 3. High-contrast obsidian/pure-white central liquid-chrome ridge */}
                    <text
                      x="560"
                      y="76"
                      fill="url(#nwsChromeFill)"
                      stroke="url(#nwsChromeFill)"
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="url(#nwsChromeFill)"
                      stroke="url(#nwsChromeFill)"
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      STARTS HERE.
                    </text>

                    {/* 4. Razor inner bright specular crest */}
                    <text
                      x="560"
                      y="76"
                      fill="none"
                      stroke="url(#nwsChromeStroke)"
                      strokeWidth="0.52"
                      strokeLinejoin="round"
                      opacity="0.95"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="none"
                      stroke="url(#nwsChromeStroke)"
                      strokeWidth="0.52"
                      strokeLinejoin="round"
                      opacity="0.95"
                    >
                      STARTS HERE.
                    </text>

                    {/* 5. Sweeping narrow pure-white mirror flash */}
                    <text
                      x="560"
                      y="76"
                      fill="url(#nwsChromeSheen)"
                      stroke="url(#nwsChromeSheen)"
                      strokeWidth="3.9"
                      strokeLinejoin="round"
                      opacity="0.82"
                    >
                      YOUR NEXT POST
                    </text>
                    <text
                      x="560"
                      y="174"
                      fill="url(#nwsChromeSheen)"
                      stroke="url(#nwsChromeSheen)"
                      strokeWidth="3.9"
                      strokeLinejoin="round"
                      opacity="0.82"
                    >
                      STARTS HERE.
                    </text>
                  </g>

                  <g transform="translate(106, 30)">
                    <g className="chrome-glint">
                      <circle cx="0" cy="0" r="16" fill="url(#nwsFlareGlow)" />
                      <path
                        d="M0,-24 L0.85,-1.15 L24,0 L0.85,1.15 L0,24 L-0.85,1.15 L-24,0 L-0.85,-1.15 Z"
                        fill="#ffffff"
                      />
                      <path
                        d="M0,-11 L0.6,-0.7 L11,0 L0.6,0.7 L0,11 L-0.6,0.7 L-11,0 L-0.6,-0.7 Z"
                        fill="#e8f3ff"
                        transform="rotate(45)"
                        opacity="0.9"
                      />
                      <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
                    </g>
                  </g>
                </svg>
              </div>

              <p className="mt-4 max-w-xl text-[15px] font-medium text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] sm:mt-5 sm:text-[17px]">
                One-time passes from ₹999. Upload your first clip in under a minute.
              </p>

              <div className="rotating-beam-btn-ring relative z-50 mt-8 inline-flex rounded-[12px] p-[2px] shadow-[0_0_28px_rgba(200,255,0,0.42),0_0_54px_rgba(200,255,0,0.22)] sm:mt-9">
                <button
                  type="button"
                  onClick={onStartCreating}
                  className="btn-lime-glow relative z-50 inline-flex items-center justify-center gap-2.5 rounded-[10px] px-9 py-4 text-[13px] font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all cursor-pointer whitespace-nowrap sm:px-10 sm:py-[18px] sm:text-sm"
                >
                  <span>Start Creating</span>
                  <ArrowRight className="pointer-events-none h-4 w-4 stroke-[2.6]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
