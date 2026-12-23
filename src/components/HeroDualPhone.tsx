import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { HERO_DEMO_PAIRS } from '../data/presets';
import { LoopingVideo } from './LoopingVideo';

const CYCLING_WORDS = ['BACKGROUND.', 'WEATHER.', 'UNIVERSE.', 'REALITY.'];

interface HeroDualPhoneProps {
  onUploadClick: () => void;
  onSeeExamples: () => void;
}

export function HeroDualPhone({ onUploadClick, onSeeExamples }: HeroDualPhoneProps) {
  const [wordIndex, setWordIndex] = useState(0);
  const [displayText, setDisplayText] = useState(CYCLING_WORDS[0]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [demoIndex, setDemoIndex] = useState(0);

  // Typewriter cycling effect matching RideFX hero headline
  useEffect(() => {
    const target = CYCLING_WORDS[wordIndex];
    let timeoutId: number;

    if (!isDeleting && displayText === target) {
      timeoutId = window.setTimeout(() => setIsDeleting(true), 1900);
    } else if (isDeleting && displayText === '') {
      setIsDeleting(false);
      setWordIndex((prev) => (prev + 1) % CYCLING_WORDS.length);
      return;
    } else {
      const nextLen = isDeleting ? displayText.length - 1 : displayText.length + 1;
      const delay = isDeleting ? 48 : 88;
      timeoutId = window.setTimeout(() => {
        setDisplayText(target.slice(0, nextLen));
      }, delay);
    }

    return () => window.clearTimeout(timeoutId);
  }, [displayText, isDeleting, wordIndex]);

  // Auto-cycle between the two real attached before/after clips (Sunset Beach & Snow Blizzard).
  // Keying on demoIndex resets the timer whenever the user manually picks a loop.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDemoIndex((prev) => (prev + 1) % 2);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [demoIndex]);

  const activePair = HERO_DEMO_PAIRS[demoIndex] || HERO_DEMO_PAIRS[0];
  const isWeatherSwap = activePair.id === 'hero-snow-blizzard';

  return (
    <section className="relative overflow-hidden border-b border-[#222224] bg-[#050505] pb-16 pt-10 sm:pb-20 sm:pt-14 lg:pb-24 lg:pt-16">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left Column: Metallic Chrome Typewriter Headline + Lime CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <p className="font-mono text-xs font-medium tracking-widest text-[#C8FF00]">
            Video-to-Video Clip Swap · Cars &amp; Motorcycles
          </p>

          <h1 className="mt-4 font-display text-[clamp(2.05rem,3.6vw,3.45rem)] font-extrabold leading-[1.06] tracking-tight">
            <span className="block text-chrome whitespace-nowrap">SWAP ANY</span>
            <span className="mt-1 inline-flex min-h-[1.12em] items-center whitespace-nowrap">
              <span className="text-[#C8FF00]">{displayText}</span>
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-[0.86em] w-[3px] bg-[#C8FF00] align-middle"
              />
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Film your ride once. Swap the location, weather, or lighting into 4K
            live-action footage while locking your exact bike, car, wheels, and rider
            frame-by-frame.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onUploadClick}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-[#050505] shadow-[0_0_28px_rgba(200,255,0,0.28)] hover:bg-[#d8ff40] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Upload Your Clip</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onSeeExamples}
              className="inline-flex items-center justify-center rounded-md border border-[#303034] bg-[#111113] px-6 py-3.5 text-sm font-semibold uppercase tracking-wide text-zinc-100 hover:border-white/50 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              See Examples
            </button>
          </div>

          {/* Interactive switcher for Sunset Beach, Snow Blizzard, BMW & Harley */}
          <div className="mt-8 flex flex-wrap items-center gap-2 text-xs">
            <span className="mr-1 text-zinc-500">Live loops:</span>
            {HERO_DEMO_PAIRS.map((pair, idx) => (
              <button
                key={pair.id}
                type="button"
                onClick={() => setDemoIndex(idx)}
                aria-pressed={idx === demoIndex}
                className={`rounded-md border px-3 py-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  idx === demoIndex
                    ? 'border-[#C8FF00] bg-[#C8FF00]/12 text-[#C8FF00]'
                    : 'border-[#222224] bg-[#111113] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                }`}
              >
                {pair.label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Right Column: Sleek Dual iPhone Pro Mockups matching reference screenshot */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto grid max-w-[460px] grid-cols-2 items-center gap-3.5 sm:max-w-[500px] sm:gap-5 lg:ml-auto lg:mr-0 lg:max-w-[520px]">
            {/* Phone 1: Original Raw Clip */}
            <div className="relative overflow-hidden rounded-[44px] border border-white/15 bg-[#2a2a2e]/90 p-[6px] shadow-[0_32px_90px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.22)] sm:rounded-[50px] sm:p-[7px]">
              <div className="relative aspect-[9/19.2] w-full overflow-hidden rounded-[38px] bg-[#0b0b0e] sm:rounded-[43px]">
                {/* Authentic iPhone Dynamic Island */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-3 z-30 h-[20px] w-[68px] -translate-x-1/2 rounded-full bg-black sm:top-3.5 sm:h-[25px] sm:w-[86px]"
                />

                {/* Pre-warmed stacked buffers: Sunset & Snow stay mounted for 0ms instant crossfade */}
                {HERO_DEMO_PAIRS.map((pair, idx) => {
                  const isActive = idx === demoIndex;
                  const shouldPrewarm = idx <= 1;
                  if (!shouldPrewarm && !isActive) return null;
                  return (
                    <div
                      key={`${pair.id}-before-layer`}
                      className={`absolute inset-0 transition-opacity duration-300 will-change-[opacity] ${
                        isActive ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        src={pair.beforeVideoUrl}
                        fallbackSrc={pair.beforeFallbackUrl}
                        priority={isActive || idx === 0}
                        active={isActive}
                        ariaLabel={`Original raw clip: ${pair.label}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                <span className="pointer-events-none absolute left-3 top-11 z-20 rounded-full bg-black/65 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md sm:left-3.5 sm:top-13">
                  Your clip
                </span>

                {/* Floating bottom card matching reference screenshot */}
                <div className="pointer-events-none absolute bottom-3.5 left-3 right-3 z-20 rounded-[20px] border border-white/10 bg-black/75 px-3.5 py-3 backdrop-blur-md sm:bottom-4 sm:left-3.5 sm:right-3.5 sm:rounded-[22px] sm:px-4 sm:py-3.5">
                  <p className="text-[10px] font-medium text-zinc-400 sm:text-[11px]">
                    {isWeatherSwap ? 'New weather' : 'New place'}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-bold text-white sm:text-[15px]">
                    {activePair.newUniverse}
                  </p>
                </div>
              </div>
            </div>

            {/* Center Electric Lime Arrow Connector */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-40 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#050505] bg-[#C8FF00] text-[#050505] shadow-[0_0_32px_rgba(200,255,0,0.52)] sm:h-13 sm:w-13"
            >
              <ArrowRight className="h-5 w-5 stroke-[2.7]" />
            </div>

            {/* Phone 2: NextWallStreet Swapped Clip */}
            <div className="relative overflow-hidden rounded-[44px] border border-[#C8FF00]/55 bg-[#3c4d0f]/85 p-[6px] shadow-[0_0_52px_rgba(200,255,0,0.18),0_32px_90px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(200,255,0,0.35)] sm:rounded-[50px] sm:p-[7px]">
              <div className="relative aspect-[9/19.2] w-full overflow-hidden rounded-[38px] bg-[#0b0b0e] sm:rounded-[43px]">
                {/* Authentic iPhone Dynamic Island */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-3 z-30 h-[20px] w-[68px] -translate-x-1/2 rounded-full bg-black sm:top-3.5 sm:h-[25px] sm:w-[86px]"
                />

                {HERO_DEMO_PAIRS.map((pair, idx) => {
                  const isActive = idx === demoIndex;
                  const shouldPrewarm = idx <= 1;
                  if (!shouldPrewarm && !isActive) return null;
                  return (
                    <div
                      key={`${pair.id}-after-layer`}
                      className={`absolute inset-0 transition-opacity duration-300 will-change-[opacity] ${
                        isActive ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        src={pair.afterVideoUrl}
                        fallbackSrc={pair.afterFallbackUrl}
                        fallbackFilterClass={pair.afterFallbackFilterClass}
                        priority={isActive || idx === 0}
                        active={isActive}
                        ariaLabel={`NextWallStreet result: ${pair.newUniverse}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}

                <span className="pointer-events-none absolute left-3 top-11 z-20 rounded-full bg-[#C8FF00] px-3 py-1 text-[11px] font-bold text-[#050505] sm:left-3.5 sm:top-13">
                  NextWallStreet
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
