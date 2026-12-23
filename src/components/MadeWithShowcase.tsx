import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SHOWCASE_ITEMS } from '../data/presets';
import type { ShowcaseItem } from '../types';
import { LoopingVideo } from './LoopingVideo';

interface MadeWithShowcaseProps {
  onMakeThis: (item: ShowcaseItem) => void;
}

export function MadeWithShowcase({ onMakeThis }: MadeWithShowcaseProps) {
  const [selectedId, setSelectedId] = useState(SHOWCASE_ITEMS[0].id);
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');

  const activeItem =
    SHOWCASE_ITEMS.find((item) => item.id === selectedId) || SHOWCASE_ITEMS[0];

  return (
    <section
      id="showcase"
      className="border-y border-[#222224] bg-[#08080a] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
              Interactive Comparison
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-chrome sm:text-4xl">
              MADE WITH NEXTWALLSTREET
            </h2>
          </div>
          <p className="max-w-md text-sm text-zinc-400">
            Select any real car or Harley-Davidson build on the left and toggle between the
            raw original clip and the universe swap.
          </p>
        </div>

        {/* Exact 3-Column RideFX Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Column 1: Clickable Build List */}
          <div className="flex flex-row gap-2.5 overflow-x-auto pb-2 no-scrollbar lg:col-span-3 lg:flex-col lg:overflow-visible lg:pb-0">
            {SHOWCASE_ITEMS.map((item) => {
              const active = item.id === activeItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setViewMode('after');
                  }}
                  aria-pressed={active}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors cursor-pointer lg:w-full ${
                    active
                      ? 'border-[#C8FF00] bg-[#141610] text-white'
                      : 'border-[#222224] bg-[#111113] text-zinc-400 hover:border-zinc-500 hover:text-zinc-100'
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        active ? 'text-[#C8FF00]' : 'text-zinc-100'
                      }`}
                    >
                      {item.shortLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 truncate">
                      {item.vehicleLabel} · {item.tool}
                    </p>
                  </div>
                  <ArrowRight
                    className={`h-4 w-4 shrink-0 hidden lg:block transition-opacity ${
                      active ? 'opacity-100 text-[#C8FF00]' : 'opacity-25'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Column 2: Center Vertical Phone Video Preview with Dual-Buffer Zero-Blank Toggle */}
          <div className="flex flex-col items-center lg:col-span-5">
            <div className="w-full max-w-[340px] overflow-hidden rounded-[32px] border border-[#2d2d32] bg-[#111113] p-2 shadow-[0_28px_70px_rgba(0,0,0,0.85)]">
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[24px] bg-[#0b0b0d]">
                {/* Both Original and NextWallStreet stay mounted for instant 0ms crossfade */}
                <div
                  className={`absolute inset-0 transition-opacity duration-200 will-change-[opacity] ${
                    viewMode === 'before' ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'
                  }`}
                >
                  <LoopingVideo
                    src={activeItem.beforeVideoUrl}
                    fallbackSrc={activeItem.beforeFallbackUrl}
                    active={viewMode === 'before'}
                    ariaLabel={`${activeItem.title} original preview`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div
                  className={`absolute inset-0 transition-opacity duration-200 will-change-[opacity] ${
                    viewMode === 'after' ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'
                  }`}
                >
                  <LoopingVideo
                    src={activeItem.afterVideoUrl}
                    fallbackSrc={activeItem.afterFallbackUrl}
                    fallbackFilterClass={activeItem.afterFallbackFilterClass}
                    active={viewMode === 'after'}
                    ariaLabel={`${activeItem.title} swapped preview`}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Original vs NextWallStreet Toggle Pill */}
                <div
                  role="group"
                  aria-label="Compare original and swapped video"
                  className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-black/80 p-1 backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('before')}
                    aria-pressed={viewMode === 'before'}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'before'
                        ? 'bg-white text-[#050505]'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('after')}
                    aria-pressed={viewMode === 'after'}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      viewMode === 'after'
                        ? 'bg-[#C8FF00] text-[#050505]'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    NextWallStreet
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: "HOW IT WAS MADE" Inspector Panel */}
          <div className="rounded-2xl border border-[#222224] bg-[#111113] p-6 lg:col-span-4">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#C8FF00]">
              How It Was Made
            </p>
            <h3 className="mt-2 font-display text-lg font-bold leading-snug text-white">
              {activeItem.title}
            </h3>

            {/* Mini Looping Before / After Video Thumbnails */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="relative aspect-[9/14] overflow-hidden rounded-xl border border-[#222224] bg-[#0b0b0d]">
                  <LoopingVideo
                    src={activeItem.beforeVideoUrl}
                    fallbackSrc={activeItem.beforeFallbackUrl}
                    ariaLabel="Original clip thumbnail"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="text-[11px] font-mono text-zinc-400">Raw input clip</p>
              </div>
              <div className="space-y-1.5">
                <div className="relative aspect-[9/14] overflow-hidden rounded-xl border border-[#C8FF00]/50 bg-[#0b0b0d]">
                  <LoopingVideo
                    src={activeItem.afterVideoUrl}
                    fallbackSrc={activeItem.afterFallbackUrl}
                    fallbackFilterClass={activeItem.afterFallbackFilterClass}
                    ariaLabel="Swapped universe clip thumbnail"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="text-[11px] font-mono text-[#C8FF00]">Swapped 4K clip</p>
              </div>
            </div>

            {/* Structured Specs */}
            <dl className="mt-6 space-y-3 border-t border-[#222224] pt-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Tool</dt>
                <dd className="font-mono font-medium text-zinc-100">{activeItem.tool}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-zinc-500">Vehicle</dt>
                <dd className="font-mono font-medium text-zinc-100">
                  {activeItem.vehicleLabel}
                </dd>
              </div>
              <div className="pt-1">
                <dt className="text-zinc-500">Prompt summary</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                  {activeItem.promptSummary}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => onMakeThis(activeItem)}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-5 py-3.5 text-sm font-bold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] transition-colors cursor-pointer"
            >
              <span>Make This</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
