import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ChromeText } from './ChromeText';
import { LoopingVideo, prefetchVideo, resolvePosterUrl } from './LoopingVideo';

interface HeroSlide {
  id: string;
  prefix: string;
  word: string;
  ctaLabel: string;
  cardLabel: string;
  cardValue: string;
  beforeVideoUrl: string;
  beforeFallbackUrl: string;
  afterVideoUrl: string;
  afterFallbackUrl: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'background',
    prefix: 'SWAP ANY',
    word: 'BACKGROUND.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New place',
    cardValue: 'Sunset Beach',
    beforeVideoUrl: '/assets/aistudio/ride-before__1__e605d2ea.mp4',
    beforeFallbackUrl: '/demos/fast/sunset-before.mp4',
    afterVideoUrl: '/assets/aistudio/ride-after__1__5eb770c8.mp4',
    afterFallbackUrl: '/demos/fast/sunset-after.mp4',
  },
  {
    id: 'car-chase',
    prefix: 'ADD A',
    word: 'CAR CHASE.',
    ctaLabel: 'TRY CAR CHASE',
    cardLabel: 'Chase car',
    cardValue: 'Beach Cruiser',
    beforeVideoUrl: '/assets/aistudio/ride-before__1__e605d2ea.mp4',
    beforeFallbackUrl: '/demos/fast/sunset-before.mp4',
    afterVideoUrl: '/assets/aistudio/police-chase_90df3bf9.mp4',
    afterFallbackUrl: '/demos/fast/police-chase.mp4',
  },
  {
    id: 'rider',
    prefix: 'SWAP ANY',
    word: 'RIDER.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New rider',
    cardValue: 'Raider',
    beforeVideoUrl: '/assets/aistudio/character-before_ca27fdd9.mp4',
    beforeFallbackUrl: '/demos/fast/character-after.mp4',
    afterVideoUrl: '/assets/aistudio/character-after__1__4e1d5f06.mp4',
    afterFallbackUrl: '/demos/fast/character-after.mp4',
  },
  {
    id: 'bike',
    prefix: 'SWAP ANY',
    word: 'BIKE.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New bike',
    cardValue: 'Red Suron',
    beforeVideoUrl: '/assets/aistudio/bike-before_469ce0a0.mp4',
    beforeFallbackUrl: '/demos/fast/bike-after.mp4',
    afterVideoUrl: '/assets/aistudio/bike-after__1__b4a5c582.mp4',
    afterFallbackUrl: '/demos/fast/bike-after.mp4',
  },
  {
    id: 'weather',
    prefix: 'SWAP ANY',
    word: 'WEATHER.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New weather',
    cardValue: 'Snow',
    beforeVideoUrl: '/assets/aistudio/snow-before__1__190f8de4.mp4',
    beforeFallbackUrl: '/demos/fast/snow-before.mp4',
    afterVideoUrl: '/assets/aistudio/snow-after__1__3fddb339.mp4',
    afterFallbackUrl: '/demos/fast/snow-after.mp4',
  },
  {
    id: 'light',
    prefix: 'SWAP ANY',
    word: 'LIGHT.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New light',
    cardValue: 'Golden sunset',
    beforeVideoUrl: '/assets/aistudio/light-before_10f5b0ef.mp4',
    beforeFallbackUrl: '/assets/aistudio/light-golden-sunset_56678954.mp4',
    afterVideoUrl: '/assets/aistudio/light-golden-sunset_56678954.mp4',
    afterFallbackUrl: '/demos/fast/lighting-sunset.mp4',
  },
  {
    id: 'place',
    prefix: 'SWAP ANY',
    word: 'PLACE.',
    ctaLabel: 'UPLOAD YOUR CLIP',
    cardLabel: 'New place',
    cardValue: 'Night garage',
    beforeVideoUrl: '/assets/aistudio/car-before_a58c2119.mp4',
    beforeFallbackUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    afterVideoUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    afterFallbackUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
  },
];

interface HeroDualPhoneProps {
  onUploadClick: () => void;
  onSeeExamples: () => void;
  onSeeTools?: () => void;
}

export function HeroDualPhone({
  onUploadClick,
  onSeeExamples,
  onSeeTools,
}: HeroDualPhoneProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [prevSlideIndex, setPrevSlideIndex] = useState<number | null>(null);
  const [headlineText, setHeadlineText] = useState(HERO_SLIDES[0].word);
  const [cardText, setCardText] = useState(HERO_SLIDES[0].cardValue);
  const [phase, setPhase] = useState<'typing' | 'holding' | 'deleting'>('holding');

  const activeSlide = HERO_SLIDES[slideIndex] || HERO_SLIDES[0];
  const nextSlideIndex = (slideIndex + 1) % HERO_SLIDES.length;
  const nextSlide = HERO_SLIDES[nextSlideIndex];
  const prevSlide = prevSlideIndex !== null ? HERO_SLIDES[prevSlideIndex] : null;

  // Pre-warm upcoming hero slide video & HD poster into RAM during hold so slide changes have 0ms delay
  useEffect(() => {
    void prefetchVideo(nextSlide.beforeVideoUrl);
    void prefetchVideo(nextSlide.afterVideoUrl);
  }, [nextSlide.beforeVideoUrl, nextSlide.afterVideoUrl]);

  // Keep outgoing slide mounted underneath until crossfade completes so zero black flash can ever appear
  useEffect(() => {
    if (prevSlideIndex === null) return;
    const timer = window.setTimeout(() => {
      setPrevSlideIndex(null);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [prevSlideIndex, slideIndex]);

  // Synchronized typewriter animation driving both the hero headline word
  // and the floating card text inside Phone 1, paired with video transitions.
  useEffect(() => {
    const targetWord = activeSlide.word;
    const targetCard = activeSlide.cardValue;
    let timeoutId: number;

    if (phase === 'holding') {
      timeoutId = window.setTimeout(() => {
        setPhase('deleting');
      }, 3800);
    } else if (phase === 'deleting') {
      if (headlineText.length > 0 || cardText.length > 0) {
        timeoutId = window.setTimeout(() => {
          setHeadlineText((prev) => prev.slice(0, Math.max(0, prev.length - 1)));
          setCardText((prev) => prev.slice(0, Math.max(0, prev.length - 1)));
        }, 38);
      } else {
        setSlideIndex((prev) => {
          setPrevSlideIndex(prev);
          return (prev + 1) % HERO_SLIDES.length;
        });
        setPhase('typing');
        return;
      }
    } else {
      const doneHeadline = headlineText.length >= targetWord.length;
      const doneCard = cardText.length >= targetCard.length;

      if (!doneHeadline || !doneCard) {
        timeoutId = window.setTimeout(() => {
          if (!doneHeadline) {
            setHeadlineText(targetWord.slice(0, headlineText.length + 1));
          }
          if (!doneCard) {
            setCardText(targetCard.slice(0, cardText.length + 1));
          }
        }, 62);
      } else {
        setPhase('holding');
        return;
      }
    }

    return () => window.clearTimeout(timeoutId);
  }, [activeSlide.cardValue, activeSlide.word, cardText, headlineText, phase]);

  return (
    <section className="relative overflow-hidden border-b border-[#222224] bg-[#050505] pb-10 pt-8 sm:pb-14 sm:pt-14 lg:pb-16 lg:pt-16">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-8 px-4 sm:gap-12 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left Column: Metallic Chrome Headline + Synced Lime Typewriter + CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 lg:col-span-6"
        >
          <h1 className="font-bold uppercase leading-[1.04] tracking-[0.03em] sm:tracking-[0.04em]">
            <span className="block whitespace-nowrap text-[clamp(2.4rem,12vw,3.9rem)] sm:text-[clamp(3.3rem,6.4vw,5.4rem)]">
              <ChromeText
                text={activeSlide.prefix}
                chromeWeight="hero"
                withGlint
                stretchX={1.32}
                stretchY={1.02}
                letterSpacing={4.8}
                wordSpacing={18}
                fontSize={52}
                viewBoxWidth={activeSlide.prefix.length > 6 ? 705 : 455}
                viewBoxHeight={78}
                glintX={20}
                glintY={21}
                glintScale={0.96}
              />
            </span>
            <span className="mt-1 inline-flex min-h-[1.12em] items-center whitespace-nowrap font-display text-[clamp(1.62rem,7.2vw,2.6rem)] font-extrabold tracking-tight sm:text-[clamp(2.2rem,4.1vw,3.9rem)]">
              <span className="text-[#C8FF00]">{headlineText}</span>
              <span
                aria-hidden="true"
                className="lime-cursor-glow ml-1.5 inline-block h-[1.06em] w-[3.5px] rounded-[1px] align-middle"
              />
            </span>
          </h1>

          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-zinc-400 sm:text-base">
            Film your ride once. Swap the bike, rider, location, weather or lighting. Or
            add a car chase.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-3.5">
            <div className="rotating-beam-btn-ring inline-flex rounded-[11px] p-[2px] shadow-[0_0_24px_rgba(200,255,0,0.34),0_0_46px_rgba(200,255,0,0.18)]">
              <button
                type="button"
                onClick={onUploadClick}
                className="btn-lime-glow inline-flex items-center justify-center gap-2 rounded-[9px] px-5 py-3 text-xs font-extrabold uppercase tracking-wide text-[#050505] transition-all whitespace-nowrap cursor-pointer sm:px-6 sm:py-3.5 sm:text-sm"
              >
                <span>{activeSlide.ctaLabel}</span>
                <ArrowRight className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onSeeExamples}
              className="inline-flex items-center justify-center rounded-md border border-[#303034] bg-[#111113] px-5 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-100 hover:border-white/50 hover:text-white transition-colors whitespace-nowrap cursor-pointer sm:px-6 sm:py-3.5 sm:text-sm"
            >
              See Examples
            </button>
          </div>
        </motion.div>

        {/* Right Column: Sleek Dual iPhone Pro Mockups */}
        <div className="relative z-10 lg:col-span-6">
          <div className="relative mx-auto grid max-w-[460px] grid-cols-2 items-center gap-3.5 sm:max-w-[500px] sm:gap-5 lg:ml-auto lg:mr-0 lg:max-w-[520px]">
            {/* Phone 1: Original Raw Clip */}
            <div className="relative overflow-hidden rounded-[18px] bg-transparent p-0 sm:rounded-[50px] sm:border sm:border-white/15 sm:bg-[#2a2a2e]/90 sm:p-[7px] sm:shadow-[0_32px_90px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.22)]">
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[18px] bg-[#0b0b0e] ring-1 ring-white/10 sm:aspect-[9/19.2] sm:rounded-[43px] sm:ring-0">
                {/* Authentic iPhone Dynamic Island (sm:/lg: only) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block sm:absolute sm:left-1/2 sm:top-3.5 sm:z-30 sm:h-[25px] sm:w-[86px] sm:-translate-x-1/2 sm:rounded-full sm:bg-black"
                />

                {/* Safety HD poster base layer so container background can never show through */}
                {(() => {
                  const basePoster = resolvePosterUrl(
                    prevSlide ? prevSlide.beforeVideoUrl : activeSlide.beforeVideoUrl
                  );
                  return basePoster ? (
                    <img
                      src={basePoster}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      decoding="sync"
                      className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover media-hdr"
                    />
                  ) : null;
                })()}

                {HERO_SLIDES.map((slide, idx) => {
                  const isActive = idx === slideIndex;
                  const isPrev = idx === prevSlideIndex && idx !== slideIndex;
                  const isNext = idx === nextSlideIndex && idx !== slideIndex && !isPrev;
                  if (!isActive && !isPrev && !isNext) return null;
                  return (
                    <div
                      key={`${slide.id}-before-layer`}
                      className={`absolute inset-0 transition-opacity duration-500 ease-out [backface-visibility:hidden] ${
                        isActive
                          ? 'z-10 opacity-100'
                          : isPrev
                          ? 'z-[5] opacity-100 pointer-events-none'
                          : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        src={slide.beforeVideoUrl}
                        fallbackSrc={slide.beforeFallbackUrl}
                        priority
                        active={isActive || isPrev}
                        ariaLabel={`Original raw clip: ${slide.cardValue}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                <span className="pointer-events-none absolute left-2.5 top-2.5 z-20 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#050505] sm:left-3.5 sm:top-13 sm:bg-black/78 sm:px-3 sm:py-1 sm:text-[11px] sm:font-semibold sm:text-white">
                  <span className="sm:hidden">Original</span>
                  <span className="hidden sm:inline">Your clip</span>
                </span>

                {/* Floating bottom card matching reference screenshot (no per-frame blur readback over 30fps video) */}
                <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-20 rounded-[12px] border border-white/12 bg-black/84 px-2.5 py-2 sm:bottom-4 sm:left-3.5 sm:right-3.5 sm:rounded-[22px] sm:px-4 sm:py-3.5">
                  <p className="text-[9.5px] font-medium text-zinc-400 sm:text-[11px]">
                    {activeSlide.cardLabel}
                  </p>
                  <p className="mt-0.5 flex min-h-[1.35em] items-center truncate text-[11px] font-bold text-white sm:text-[15px]">
                    <span>{cardText}</span>
                    {phase !== 'holding' && (
                      <span
                        aria-hidden="true"
                        className="ml-0.5 inline-block h-[0.95em] w-[1.5px] bg-white/80 align-middle"
                      />
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Center Electric Lime Arrow Connector (sm:/lg: only — clean pair on mobile) */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:flex sm:absolute sm:left-1/2 sm:top-1/2 sm:z-40 sm:h-13 sm:w-13 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:items-center sm:justify-center sm:rounded-full sm:border-[3px] sm:border-[#050505] sm:bg-[#C8FF00] sm:text-[#050505] sm:shadow-[0_0_32px_rgba(200,255,0,0.52)]"
            >
              <ArrowRight className="h-5 w-5 stroke-[2.7]" />
            </div>

            {/* Phone 2: NextWallStreet Swapped Clip */}
            <div className="relative overflow-hidden rounded-[18px] bg-transparent p-0 sm:rounded-[50px] sm:border sm:border-[#C8FF00]/55 sm:bg-[#3c4d0f]/85 sm:p-[7px] sm:shadow-[0_0_52px_rgba(200,255,0,0.18),0_32px_90px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(200,255,0,0.35)]">
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[18px] bg-[#0b0b0e] ring-1 ring-white/10 sm:aspect-[9/19.2] sm:rounded-[43px] sm:ring-0">
                {/* Authentic iPhone Dynamic Island (sm:/lg: only) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block sm:absolute sm:left-1/2 sm:top-3.5 sm:z-30 sm:h-[25px] sm:w-[86px] sm:-translate-x-1/2 sm:rounded-full sm:bg-black"
                />

                {/* Safety HD poster base layer so container background can never show through */}
                {(() => {
                  const basePoster = resolvePosterUrl(
                    prevSlide ? prevSlide.afterVideoUrl : activeSlide.afterVideoUrl
                  );
                  return basePoster ? (
                    <img
                      src={basePoster}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      decoding="sync"
                      className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover media-hdr"
                    />
                  ) : null;
                })()}

                {HERO_SLIDES.map((slide, idx) => {
                  const isActive = idx === slideIndex;
                  const isPrev = idx === prevSlideIndex && idx !== slideIndex;
                  const isNext = idx === nextSlideIndex && idx !== slideIndex && !isPrev;
                  if (!isActive && !isPrev && !isNext) return null;
                  return (
                    <div
                      key={`${slide.id}-after-layer`}
                      className={`absolute inset-0 transition-opacity duration-500 ease-out [backface-visibility:hidden] ${
                        isActive
                          ? 'z-10 opacity-100'
                          : isPrev
                          ? 'z-[5] opacity-100 pointer-events-none'
                          : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        src={slide.afterVideoUrl}
                        fallbackSrc={slide.afterFallbackUrl}
                        priority
                        active={isActive || isPrev}
                        ariaLabel={`NextWallStreet result: ${slide.cardValue}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}

                <span className="pointer-events-none absolute left-2.5 top-2.5 z-20 rounded-full bg-black/82 px-2.5 py-0.5 text-[10px] font-bold text-white sm:left-3.5 sm:top-13 sm:bg-[#C8FF00] sm:px-3 sm:py-1 sm:text-[11px] sm:text-[#050505]">
                  NextWallStreet
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Centered subtle bottom anchor matching reference (sm:/lg: only) */}
      <div className="mt-10 hidden justify-center sm:flex">
        <button
          type="button"
          onClick={onSeeTools || onSeeExamples}
          className="inline-flex flex-col items-center gap-0.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <span>See every tool</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
