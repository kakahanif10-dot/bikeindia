import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { HERO_DEMO_PAIRS } from '../data/presets';
import { LoopingVideo } from './LoopingVideo';

const CYCLING_WORDS = ['UNIVERSE.', 'REALITY.', 'BACKGROUND.', 'WEATHER.'];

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
      timeoutId = window.setTimeout(() => setIsDeleting(true), 1700);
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

  // Auto-cycle hero dual-phone showcase between BMW Cabriolet & Harley-Davidson Cruiser
  useEffect(() => {
    const timer = window.setInterval(() => {
      setDemoIndex((prev) => (prev + 1) % HERO_DEMO_PAIRS.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, []);

  const activePair = HERO_DEMO_PAIRS[demoIndex];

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
            Video-to-Video Clip Swap · Cars &amp; Harley-Davidson
          </p>

          <h1 className="mt-4 font-display text-[clamp(2.05rem,3.6vw,3.45rem)] font-extrabold leading-[1.06] tracking-tight">
            <span className="block text-chrome whitespace-nowrap">SWAP ANY</span>
            <span className="mt-1 inline-flex min-h-[1.12em] items-center whitespace-nowrap">
              <span className="text-chrome">{displayText}</span>
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-[0.86em] w-[3px] bg-[#C8FF00] align-middle"
              />
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Upload one raw clip of your car, open-top cabriolet, or moving Harley-Davidson
            cruiser. Swap the entire world into 4K live-action footage while locking your
            exact paint, wheels, chrome exhaust, and rider frame-by-frame.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onUploadClick}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] transition-colors whitespace-nowrap cursor-pointer"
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

          {/* Interactive switcher between BMW Cabriolet & Harley-Davidson live demo pairs */}
          <div className="mt-8 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-zinc-500">Live demo:</span>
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

        {/* Right Column: Dual Vertical 9:16 Phone Mockups */}
        <div className="lg:col-span-6">
          <div className="relative mx-auto grid max-w-[560px] grid-cols-2 items-center gap-4 sm:gap-7">
            {/* Phone 1: Original Raw Clip */}
            <div className="relative overflow-hidden rounded-[28px] border border-[#2a2a2e] bg-[#111113] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-black">
                <LoopingVideo
                  src={activePair.beforeVideoUrl}
                  fallbackSrc={activePair.beforeFallbackUrl}
                  ariaLabel={`Original raw clip: ${activePair.label}`}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 backdrop-blur-sm">
                  Your clip
                </span>
                <p className="pointer-events-none absolute bottom-3 left-3 right-3 text-[11px] font-medium text-zinc-300 truncate">
                  {activePair.label}
                </p>
              </div>
            </div>

            {/* Center Electric Lime Arrow Connector */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#C8FF00] text-[#050505] shadow-[0_0_28px_rgba(200,255,0,0.45)] sm:h-12 sm:w-12"
            >
              <ArrowRight className="h-5 w-5 stroke-[2.6]" />
            </div>

            {/* Phone 2: NextWallStreet Universe Swap */}
            <div className="relative overflow-hidden rounded-[28px] border border-[#C8FF00]/60 bg-[#111113] p-1.5 shadow-[0_24px_60px_rgba(200,255,0,0.12)]">
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-black">
                <LoopingVideo
                  src={activePair.afterVideoUrl}
                  fallbackSrc={activePair.afterFallbackUrl}
                  fallbackFilterClass={activePair.afterFallbackFilterClass}
                  ariaLabel={`NextWallStreet universe swap: ${activePair.newUniverse}`}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
                <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#C8FF00] px-2.5 py-1 text-[11px] font-bold text-[#050505]">
                  NextWallStreet
                </span>
                <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-xl border border-white/15 bg-black/75 px-3 py-2 backdrop-blur-md">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#C8FF00]">
                    New universe
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-white">
                    {activePair.newUniverse}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
