import { useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  STREET_WEATHER_HARLEY_PRESETS,
  UNIVERSE_CAROUSEL_PRESETS,
} from '../data/presets';
import type { MotionPreset } from '../types';
import { LoopingVideo } from './LoopingVideo';

interface PresetCarouselRowProps {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  presets: MotionPreset[];
  selectedPresetId: string;
  onSelectPreset: (preset: MotionPreset) => void;
}

function PresetCarouselRow({
  id,
  eyebrow,
  title,
  subtitle,
  presets,
  selectedPresetId,
  onSelectPreset,
}: PresetCarouselRowProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollByCards = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(300, el.clientWidth * 0.72);
    el.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: 'smooth',
    });
  };

  return (
    <div id={id} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
            {eyebrow}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-chrome sm:text-3xl">
            {title}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm text-zinc-400">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollByCards('prev')}
            aria-label={`Scroll ${title} left`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#111113] text-zinc-200 hover:border-[#C8FF00] hover:text-[#C8FF00] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards('next')}
            aria-label={`Scroll ${title} right`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#111113] text-zinc-200 hover:border-[#C8FF00] hover:text-[#C8FF00] transition-colors cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Track — 100% Live Looping <video> Cards */}
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar"
      >
        {presets.map((preset) => {
          const isSelected = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`group relative flex w-[258px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-[#111113] text-left transition-all duration-200 hover:-translate-y-1 cursor-pointer sm:w-[272px] ${
                isSelected
                  ? 'border-[#C8FF00] shadow-[0_0_26px_rgba(200,255,0,0.16)]'
                  : 'border-[#222224] hover:border-[#C8FF00]/80'
              }`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-black">
                <LoopingVideo
                  src={preset.videoUrl}
                  fallbackSrc={preset.fallbackVideoUrl}
                  fallbackFilterClass={preset.fallbackFilterClass}
                  ariaLabel={`${preset.title} looping video preview`}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/25 to-transparent" />

                {preset.badge && (
                  <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-[#C8FF00] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#050505]">
                    {preset.badge}
                  </span>
                )}

                {preset.vehicleFocus === 'motorcycle' && (
                  <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-white/20 bg-black/70 px-2 py-1 font-mono text-[10px] font-medium text-zinc-100 backdrop-blur-sm">
                    Harley / Bike
                  </span>
                )}

                <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5">
                  <p className="text-[11px] font-mono text-zinc-400">
                    {preset.category}
                  </p>
                  <h3 className="mt-0.5 font-display text-sm font-bold leading-snug text-white">
                    {preset.shortName}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-300">
                    {preset.tagline}
                  </p>
                </div>
              </div>

              <div
                className={`flex w-full items-center justify-between border-t border-[#222224] px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-[#C8FF00] text-[#050505]'
                    : 'bg-[#0b0b0d] text-zinc-200 group-hover:text-[#C8FF00]'
                }`}
              >
                <span>{isSelected ? 'Selected in editor' : 'Open editor'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface PresetCarouselsProps {
  selectedPresetId: string;
  onSelectPreset: (preset: MotionPreset) => void;
}

export function PresetCarousels({
  selectedPresetId,
  onSelectPreset,
}: PresetCarouselsProps) {
  return (
    <section
      id="scenes"
      className="mx-auto max-w-[1400px] space-y-16 px-4 py-16 sm:px-6 lg:px-8 lg:py-24"
    >
      <PresetCarouselRow
        id="universes-to-drive"
        eyebrow="Row 1 · 6 Live-Action Universes"
        title="UNIVERSES TO DRIVE"
        subtitle="Iconic anime and gaming worlds rendered as raw candid street footage — zero cartoon filters."
        presets={UNIVERSE_CAROUSEL_PRESETS}
        selectedPresetId={selectedPresetId}
        onSelectPreset={onSelectPreset}
      />

      <PresetCarouselRow
        id="streets-neon-weather"
        eyebrow="Row 2 · 12 Streets, Weather & Harley Cruiser Rides"
        title="STREETS, NEON & WEATHER"
        subtitle="Includes 3 dedicated moving Harley-Davidson / cruiser scenes, midnight neon, coastal fog, Arctic ice, and Monaco F1."
        presets={STREET_WEATHER_HARLEY_PRESETS}
        selectedPresetId={selectedPresetId}
        onSelectPreset={onSelectPreset}
      />
    </section>
  );
}
