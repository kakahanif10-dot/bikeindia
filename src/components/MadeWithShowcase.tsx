import { memo, useEffect, useState } from 'react';
import { ArrowRight, Camera } from 'lucide-react';
import type { ShowcaseItem, ToolCategoryId, VehicleType } from '../types';
import { ChromeText } from './ChromeText';
import { LoopingVideo, prefetchVideo, resolvePosterUrl } from './LoopingVideo';

interface LookVariant {
  id: 'sunset' | 'snow' | 'storm' | 'night';
  label: string;
  image: string;
  swatchClass: string;
  glowStyle: string;
}

const OVERLOOK_LOOKS: LookVariant[] = [
  {
    id: 'sunset',
    label: 'Sunset',
    image: '/assets/hd/light-sunset-hd.jpg',
    swatchClass: 'from-[#f4a261] via-[#c85a17] to-[#2e1508]',
    glowStyle: 'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(200,98,28,0.46) 0%, rgba(72,30,12,0.18) 52%, transparent 78%)',
  },
  {
    id: 'snow',
    label: 'Snow',
    image: '/assets/hd/look-snow-hd.jpg',
    swatchClass: 'from-[#e2f1ff] via-[#7ba6cc] to-[#23384d]',
    glowStyle: 'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(125,180,225,0.34) 0%, rgba(35,58,82,0.18) 52%, transparent 78%)',
  },
  {
    id: 'storm',
    label: 'Storm',
    image: '/assets/hd/look-storm-hd.jpg',
    swatchClass: 'from-[#94a3b8] via-[#475569] to-[#0f172a]',
    glowStyle: 'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(100,116,139,0.38) 0%, rgba(15,23,42,0.22) 52%, transparent 78%)',
  },
  {
    id: 'night',
    label: 'Night',
    image: '/assets/hd/look-night-hd.jpg',
    swatchClass: 'from-[#334155] via-[#1e293b] to-[#05070b]',
    glowStyle: 'radial-gradient(ellipse 68% 62% at 50% 42%, rgba(56,74,104,0.34) 0%, rgba(8,12,20,0.24) 52%, transparent 78%)',
  },
];

interface ShowcaseEntry {
  id: string;
  title: string;
  toolLabel: string;
  toolId: ToolCategoryId;
  vehicleLabel: string;
  vehicleType: VehicleType;
  presetId: string;
  promptNote: string;
  ctaFootnote: string;
  thumbImage: string;
  clipDurationLabel: string;
  inputCard1Image?: string;
  inputCard1Video?: string;
  inputCard2Title: string;
  inputCard2Caption: string;
  inputCard2Image?: string;
  inputCard2Type: 'image' | 'camera' | 'look-swatch';
  mediaType: 'video' | 'image-looks';
  beforeVideoUrl?: string;
  beforeFallbackUrl?: string;
  afterVideoUrl?: string;
  afterFallbackUrl?: string;
  beforeImageUrl?: string;
  glowStyle: string;
}

const SHOWCASE_ENTRIES: ShowcaseEntry[] = [
  {
    id: 'sunset-beach-wheelie',
    title: 'Sunset beach wheelie',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'sunset-beach-wheelie',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor with Sunset Beach picked',
    thumbImage: '/assets/hd/ride-after-hd.jpg',
    clipDurationLabel: '17 seconds',
    inputCard1Image: '/assets/hd/ride-before-hd.jpg',
    inputCard2Title: 'Place',
    inputCard2Caption: 'Sunset Beach',
    inputCard2Image: '/assets/hd/place-sunset-beach-ref-hd.jpg',
    inputCard2Type: 'image',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/ride-before_e605d2ea.mp4',
    beforeFallbackUrl: '/demos/fast/sunset-before.mp4',
    afterVideoUrl: '/assets/aistudio/ride-after__1__5eb770c8.mp4',
    afterFallbackUrl: '/demos/fast/sunset-after.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(190,72,82,0.34) 0%, rgba(55,20,28,0.14) 55%, transparent 78%)',
  },
  {
    id: 'beach-cruiser-pursuit',
    title: 'Beach Cruiser pursuit',
    toolLabel: 'Car Chase',
    toolId: 'CAR CHASE',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'beach-cruiser-pursuit',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor with the Beach Cruiser picked',
    thumbImage: '/assets/hd/police-chase-hd.jpg',
    clipDurationLabel: '5 seconds',
    inputCard1Image: '/assets/hd/ride-before-hd.jpg',
    inputCard2Title: 'Chase car',
    inputCard2Caption: 'Beach Cruiser',
    inputCard2Image: '/assets/hd/chase-suv-hd.jpg',
    inputCard2Type: 'image',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/ride-before_e605d2ea.mp4',
    beforeFallbackUrl: '/demos/fast/sunset-before.mp4',
    afterVideoUrl: '/assets/aistudio/police-chase_90df3bf9.mp4',
    afterFallbackUrl: '/demos/fast/police-chase.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(100,116,139,0.28) 0%, rgba(24,28,36,0.14) 55%, transparent 78%)',
  },
  {
    id: 'rider-turned-raider',
    title: 'Rider turned raider',
    toolLabel: 'Character Swap',
    toolId: 'CHARACTER SWAP',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'rider-turned-raider',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor with Raider picked',
    thumbImage: '/assets/hd/character-after-hd.jpg',
    clipDurationLabel: '13 seconds',
    inputCard1Image: '/assets/hd/character-before-hd.jpg',
    inputCard2Title: 'Character',
    inputCard2Caption: 'Raider',
    inputCard2Image: '/assets/hd/character-raider-hd.jpg',
    inputCard2Type: 'image',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/character-before_ca27fdd9.mp4',
    beforeFallbackUrl: '/demos/fast/character-after.mp4',
    afterVideoUrl: '/assets/aistudio/character-after__1__4e1d5f06.mp4',
    afterFallbackUrl: '/demos/fast/character-after.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(92,92,102,0.26) 0%, rgba(24,24,28,0.14) 55%, transparent 78%)',
  },
  {
    id: 'fall-overlook',
    title: 'Fall overlook',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'fall-overlook',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor with Fall Landscape picked',
    thumbImage: '/assets/hd/fall-after-hd.jpg',
    clipDurationLabel: '15 seconds',
    inputCard1Image: '/assets/hd/light-before-hd.jpg',
    inputCard2Title: 'Place',
    inputCard2Caption: 'Fall Landscape',
    inputCard2Image: '/assets/hd/place-fall-landscape.jpg',
    inputCard2Type: 'image',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    beforeFallbackUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    afterVideoUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    afterFallbackUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(168,85,28,0.34) 0%, rgba(52,24,10,0.14) 55%, transparent 78%)',
  },
  {
    id: 'truck-night-garage',
    title: 'Truck at a night garage',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    vehicleLabel: 'Car or truck',
    vehicleType: 'car',
    presetId: 'truck-night-garage',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor with Car Garage picked',
    thumbImage: '/assets/hd/place-car-garage-hd.jpg',
    clipDurationLabel: '11 seconds',
    inputCard1Video: '/assets/aistudio/car-before_a58c2119.mp4',
    inputCard2Title: 'Place',
    inputCard2Caption: 'Car Garage',
    inputCard2Image: '/assets/hd/place-car-garage-hd.jpg',
    inputCard2Type: 'image',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/car-before_a58c2119.mp4',
    beforeFallbackUrl: '/assets/aistudio/car-before_a58c2119.mp4',
    afterVideoUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    afterFallbackUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(45,62,88,0.28) 0%, rgba(12,18,28,0.14) 55%, transparent 78%)',
  },
  {
    id: 'white-bike-to-red-bike',
    title: 'White bike to red bike',
    toolLabel: 'Bike Swap',
    toolId: 'BIKE SWAP',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'white-bike-to-red-bike',
    promptNote: 'None. Just the clip and one pick.',
    ctaFootnote: 'Opens the editor',
    thumbImage: '/assets/hd/bike-after-hd.jpg',
    clipDurationLabel: '10 seconds',
    inputCard1Image: '/assets/hd/bike-before-hd.jpg',
    inputCard2Title: 'New bike',
    inputCard2Caption: 'Photos of the new bike',
    inputCard2Type: 'camera',
    mediaType: 'video',
    beforeVideoUrl: '/assets/aistudio/bike-before_469ce0a0.mp4',
    beforeFallbackUrl: '/demos/fast/bike-after.mp4',
    afterVideoUrl: '/assets/aistudio/bike-after__1__b4a5c582.mp4',
    afterFallbackUrl: '/demos/fast/bike-after.mp4',
    glowStyle: 'radial-gradient(ellipse 66% 58% at 50% 42%, rgba(146,56,112,0.32) 0%, rgba(42,16,38,0.14) 55%, transparent 78%)',
  },
  {
    id: 'one-overlook-four-looks',
    title: 'One overlook, four looks',
    toolLabel: 'Lighting & Weather',
    toolId: 'LIGHTING',
    vehicleLabel: 'Bike',
    vehicleType: 'motorcycle',
    presetId: 'one-overlook-four-looks',
    promptNote: 'None. Pick a look and a strength.',
    ctaFootnote: 'Opens the editor with Sunset picked',
    thumbImage: '/assets/hd/light-sunset-hd.jpg',
    clipDurationLabel: 'First frame',
    inputCard1Image: '/assets/hd/light-before-hd.jpg',
    inputCard2Title: 'Look',
    inputCard2Caption: 'Sunset',
    inputCard2Type: 'look-swatch',
    mediaType: 'image-looks',
    beforeImageUrl: '/assets/hd/light-before-hd.jpg',
    glowStyle: OVERLOOK_LOOKS[0].glowStyle,
  },
];

interface MadeWithShowcaseProps {
  onMakeThis: (item: ShowcaseItem) => void;
}

export const MadeWithShowcase = memo(function MadeWithShowcase({
  onMakeThis,
}: MadeWithShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [activeLookIndex, setActiveLookIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isManualLooks, setIsManualLooks] = useState(false);

  const activeEntry = SHOWCASE_ENTRIES[activeIndex] || SHOWCASE_ENTRIES[0];
  const activeLook = OVERLOOK_LOOKS[activeLookIndex] || OVERLOOK_LOOKS[0];
  const isLooksEntry = activeEntry.mediaType === 'image-looks';

  // Auto-cycle across all 7 showcase builds; on "One overlook, four looks",
  // keep the snappy cadence in auto-play, and slow down smoothly when the user clicks it.
  useEffect(() => {
    const isLast = activeEntry.id === 'one-overlook-four-looks';
    if (isPaused && !isLast) return;
    const delayMs = isLast ? (isManualLooks ? 2400 : 650) : 6200;

    const timer = window.setTimeout(() => {
      if (isLast && activeLookIndex < OVERLOOK_LOOKS.length - 1) {
        setActiveLookIndex((prev) => prev + 1);
      } else {
        setActiveLookIndex(0);
        setViewMode('after');
        setIsManualLooks(false);
        setActiveIndex((prev) => (prev + 1) % SHOWCASE_ENTRIES.length);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [activeIndex, activeLookIndex, activeEntry.id, isPaused, isManualLooks]);

  const activeGlow = isLooksEntry ? activeLook.glowStyle : activeEntry.glowStyle;

  const handleSelectEntry = (idx: number) => {
    const selectedIsLooks = SHOWCASE_ENTRIES[idx]?.id === 'one-overlook-four-looks';
    setActiveIndex(idx);
    setViewMode('after');
    setIsManualLooks(selectedIsLooks);
    if (selectedIsLooks) {
      setActiveLookIndex(0);
    }
  };

  const handleMakeThisClick = () => {
    onMakeThis({
      id: activeEntry.id,
      recipeId: activeEntry.id,
      title: activeEntry.title,
      shortLabel: activeEntry.title,
      tool: activeEntry.toolId,
      toolLabel: activeEntry.toolLabel,
      vehicleLabel: activeEntry.vehicleLabel,
      vehicleType: activeEntry.vehicleType,
      presetId: activeEntry.id,
      lookId: isLooksEntry ? activeLook.id : undefined,
      promptSummary: activeEntry.promptNote,
      beforeVideoUrl: activeEntry.beforeVideoUrl || '/demos/fast/sunset-before.mp4',
      beforeFallbackUrl: activeEntry.beforeFallbackUrl || '/demos/fast/sunset-before.mp4',
      afterVideoUrl: activeEntry.afterVideoUrl || '/demos/fast/sunset-after.mp4',
      afterFallbackUrl: activeEntry.afterFallbackUrl || '/demos/fast/sunset-after.mp4',
    });
  };

  const ctaFootnoteText = isLooksEntry
    ? `Opens the editor with ${activeLook.label} picked`
    : activeEntry.ctaFootnote;

  return (
    <section
      id="showcase"
      className="border-y border-[#222224] bg-[#050505] py-12 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="leading-none sm:text-[42px] lg:text-[54px]">
            <ChromeText
              text="MADE WITH NEXTWALLSTREET"
              chromeWeight="hero"
              withGlint
              autoFitWidth
              fullWidthMobile
              stretchX={1.12}
              stretchY={1.06}
              letterSpacing={2.2}
              wordSpacing={12}
              fontSize={52}
              viewBoxWidth={1520}
              viewBoxHeight={78}
              glintX={20}
              glintY={21}
              glintScale={0.82}
            />
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Pick one to see the clip, what went in, and make your own.
          </p>
        </div>

        {/* Unified 3-Column Rounded Showcase Container on Desktop; exact recorder stack on Mobile */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="flex flex-col lg:grid lg:grid-cols-[265px_1fr_345px] lg:overflow-hidden lg:rounded-[22px] lg:border lg:border-[#222224] lg:bg-[#09090b] lg:shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
        >
          {/* Column 1: Build Selector List (below preview on mobile, left sidebar on lg:) */}
          <aside className="order-2 mt-4 lg:order-1 lg:mt-0 lg:border-r lg:border-[#1f1f22] lg:bg-[#0b0b0d] lg:p-4">
            <p className="mb-3 hidden px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 lg:block">
              Made with NextWallStreet
            </p>
            <div className="flex flex-row gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory touch-scroll-x no-scrollbar lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0">
              {SHOWCASE_ENTRIES.map((entry, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => {
                      if (entry.beforeVideoUrl) void prefetchVideo(entry.beforeVideoUrl);
                      if (entry.afterVideoUrl) void prefetchVideo(entry.afterVideoUrl);
                    }}
                    onFocus={() => {
                      if (entry.beforeVideoUrl) void prefetchVideo(entry.beforeVideoUrl);
                      if (entry.afterVideoUrl) void prefetchVideo(entry.afterVideoUrl);
                    }}
                    onClick={() => handleSelectEntry(idx)}
                    aria-pressed={isActive}
                    className={`group flex w-[62vw] max-w-[235px] shrink-0 snap-start items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer lg:w-full lg:max-w-none ${
                      isActive
                        ? 'bg-[#19191c] ring-1 ring-white/20 lg:ring-white/15'
                        : 'bg-[#0b0b0d] ring-1 ring-[#1e1e22] hover:bg-white/[0.04] lg:bg-transparent lg:ring-0'
                    }`}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#141416] ring-1 ring-white/10">
                      <img
                        src={entry.thumbImage}
                        alt={entry.title}
                        loading="lazy"
                        className="h-full w-full object-cover media-hdr"
                      />
                    </div>
                    <div className="min-w-0 pr-1">
                      <p
                        className={`truncate text-[13px] font-bold leading-snug ${
                          isActive ? 'text-white' : 'text-zinc-200 group-hover:text-white'
                        }`}
                      >
                        {entry.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                        {entry.toolLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Column 2: Center Floating Preview Stage (FIRST on mobile, center on lg:) */}
          <div className="order-1 relative flex min-h-[420px] items-center justify-center overflow-hidden rounded-[22px] bg-[#050505] px-4 py-5 sm:min-h-[560px] sm:py-10 lg:order-2 lg:min-h-[600px] lg:rounded-none">
            {/* Ambient radial glow tinted to the active build / look */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${
                isLooksEntry
                  ? isManualLooks
                    ? 'transition-all duration-500'
                    : ''
                  : 'transition-all duration-300'
              }`}
              style={{ background: activeGlow }}
            />

            {/* Floating Rounded Preview Card */}
            <div className="relative z-10 w-full max-w-[min(78vw,280px)] overflow-hidden rounded-[22px] bg-[#0b0b0d] shadow-[0_28px_70px_rgba(0,0,0,0.88)] ring-1 ring-white/12 sm:max-w-[310px]">
              <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#0b0b0d]">
                {isLooksEntry ? (
                  <>
                    <img
                      src={activeEntry.beforeImageUrl}
                      alt="Original overlook bike"
                      loading="eager"
                      decoding="sync"
                      className={`absolute inset-0 h-full w-full object-cover media-hdr ${
                        isManualLooks ? 'transition-opacity duration-500' : ''
                      } ${
                        viewMode === 'before' ? 'z-10 opacity-100' : 'z-0 opacity-0'
                      }`}
                    />
                    {OVERLOOK_LOOKS.map((look, idx) => (
                      <img
                        key={look.id}
                        src={look.image}
                        alt={`${look.label} overlook result`}
                        loading="eager"
                        decoding="sync"
                        className={`absolute inset-0 h-full w-full object-cover media-hdr ${
                          isManualLooks ? 'transition-opacity duration-500' : ''
                        } ${
                          viewMode === 'after' && idx === activeLookIndex
                            ? 'z-10 opacity-100'
                            : 'z-0 opacity-0'
                        }`}
                      />
                    ))}
                  </>
                ) : (
                  <>
                    {/* Safety HD poster base layer so showcase stage never flashes black */}
                    {(() => {
                      const basePoster = resolvePosterUrl(
                        viewMode === 'before'
                          ? activeEntry.beforeVideoUrl || ''
                          : activeEntry.afterVideoUrl || ''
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
                    <div
                      className={`absolute inset-0 transition-opacity duration-300 ease-out [backface-visibility:hidden] ${
                        viewMode === 'before'
                          ? 'z-10 opacity-100'
                          : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        key={`${activeEntry.id}-before`}
                        src={activeEntry.beforeVideoUrl!}
                        fallbackSrc={activeEntry.beforeFallbackUrl}
                        active={viewMode === 'before'}
                        priority
                        fallbackFilterClass={
                          activeEntry.id === 'fall-overlook'
                            ? 'grayscale-[0.65] brightness-[0.9] contrast-[0.92]'
                            : undefined
                        }
                        ariaLabel={`${activeEntry.title} original clip`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div
                      className={`absolute inset-0 transition-opacity duration-300 ease-out [backface-visibility:hidden] ${
                        viewMode === 'after'
                          ? 'z-10 opacity-100'
                          : 'z-0 opacity-0 pointer-events-none'
                      }`}
                    >
                      <LoopingVideo
                        key={`${activeEntry.id}-after`}
                        src={activeEntry.afterVideoUrl!}
                        fallbackSrc={activeEntry.afterFallbackUrl}
                        active={viewMode === 'after'}
                        priority
                        ariaLabel={`${activeEntry.title} NextWallStreet result`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </>
                )}

                {/* Top-center Original / NextWallStreet Pill Toggle */}
                <div
                  role="group"
                  aria-label="Compare original and swapped preview"
                  className="absolute left-1/2 top-3.5 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/15 bg-black/82 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('before')}
                    aria-pressed={viewMode === 'before'}
                    className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'before'
                        ? 'bg-white text-[#050505]'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('after')}
                    aria-pressed={viewMode === 'after'}
                    className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'after'
                        ? 'bg-white text-[#050505]'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    NextWallStreet
                  </button>
                </div>

                {/* Bottom 4-Look Selector Pills for "One overlook, four looks" */}
                {isLooksEntry && (
                  <div
                    role="group"
                    aria-label="Select overlook lighting look"
                    className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5"
                  >
                    {OVERLOOK_LOOKS.map((look, idx) => {
                      const selected = idx === activeLookIndex;
                      return (
                        <button
                          key={look.id}
                          type="button"
                          onClick={() => {
                            setIsManualLooks(true);
                            setViewMode('after');
                            setActiveLookIndex(idx);
                          }}
                          aria-pressed={selected}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-white text-[#050505] shadow-md'
                              : 'border border-white/15 bg-black/75 text-zinc-200 hover:bg-black/90 hover:text-white'
                          }`}
                        >
                          {look.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Column 3: "HOW IT WAS MADE" Inspector Panel (third on mobile, right column on lg:) */}
          <div className="order-3 flex flex-col justify-between pt-6 lg:border-l lg:border-[#1f1f22] lg:bg-[#0b0b0d] lg:p-6">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                How it was made
              </p>
              <h3 className="mt-2 font-display text-lg font-bold leading-snug text-white sm:text-xl">
                {activeEntry.title}
              </h3>
              <p className="mt-1.5 flex items-center gap-2 text-xs text-zinc-400">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[#C8FF00]"
                />
                <span>{activeEntry.toolLabel}</span>
              </p>

              <p className="mt-5 text-[11px] font-medium text-zinc-500">What went in</p>

              {/* Two Input Cards */}
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                {/* Input 1: Their clip */}
                <div>
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-[#141416]">
                    {activeEntry.inputCard1Video ? (
                      <LoopingVideo
                        src={activeEntry.inputCard1Video}
                        fallbackSrc={activeEntry.inputCard1Video}
                        ariaLabel="Original input clip frame"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={activeEntry.inputCard1Image}
                        alt="Their clip thumbnail"
                        loading="lazy"
                        className="h-full w-full object-cover media-hdr"
                      />
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold text-white">Their clip</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {activeEntry.clipDurationLabel}
                  </p>
                </div>

                {/* Input 2: Place / Chase car / Character / New bike / Look */}
                <div>
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-[#141416]">
                    {activeEntry.inputCard2Type === 'camera' ? (
                      <div className="flex h-full w-full items-center justify-center bg-[#0f0f12] text-zinc-500">
                        <Camera className="h-5 w-5" aria-hidden="true" />
                      </div>
                    ) : activeEntry.inputCard2Type === 'look-swatch' ? (
                      <div
                        className={`h-full w-full bg-gradient-to-b ${activeLook.swatchClass}`}
                      />
                    ) : (
                      <img
                        src={activeEntry.inputCard2Image}
                        alt={activeEntry.inputCard2Caption}
                        loading="lazy"
                        className="h-full w-full object-cover media-hdr"
                      />
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold text-white">
                    {activeEntry.inputCard2Title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                    {activeEntry.inputCard2Type === 'look-swatch'
                      ? activeLook.label
                      : activeEntry.inputCard2Caption}
                  </p>
                </div>
              </div>

              {/* Clean Key-Value Spec Rows */}
              <dl className="mt-6 divide-y divide-[#1f1f22] border-t border-[#1f1f22] text-xs">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-zinc-500">Tool</dt>
                  <dd className="font-semibold text-white">{activeEntry.toolLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-zinc-500">Vehicle</dt>
                  <dd className="font-semibold text-white">{activeEntry.vehicleLabel}</dd>
                </div>
                <div className="flex items-start justify-between gap-3 py-3">
                  <dt className="shrink-0 text-zinc-500">Prompt</dt>
                  <dd className="text-right font-semibold text-white">
                    {activeEntry.promptNote}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5">
              <button
                type="button"
                onClick={handleMakeThisClick}
                className="btn-lime-glow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[#050505] transition-all cursor-pointer"
              >
                <span>Make this</span>
                <ArrowRight className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
              </button>
              <p className="mt-2.5 text-center text-[11px] text-zinc-500">
                {ctaFootnoteText}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
