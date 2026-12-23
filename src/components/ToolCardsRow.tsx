import { ArrowRight } from 'lucide-react';
import { TOOL_CARDS } from '../data/presets';
import type { ToolCardItem } from '../types';
import { LoopingVideo } from './LoopingVideo';

interface ToolCardsRowProps {
  onOpenTool: (tool: ToolCardItem) => void;
}

export function ToolCardsRow({ onOpenTool }: ToolCardsRowProps) {
  return (
    <section className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
            AI Clip Swap Tools
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-chrome sm:text-3xl">
            BUILT FOR CARS &amp; CRUISERS
          </h2>
        </div>
        <p className="max-w-md text-sm text-zinc-400">
          Pick a workflow to preload the studio editor with calibrated geometry locks for
          cars, cabriolets, or moving motorcycles.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {TOOL_CARDS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => onOpenTool(tool)}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#222224] bg-[#111113] text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#C8FF00]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] cursor-pointer"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-black">
              <LoopingVideo
                src={tool.videoUrl}
                fallbackSrc={tool.fallbackVideoUrl}
                fallbackFilterClass={tool.fallbackFilterClass}
                ariaLabel={`${tool.title} looping preview`}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/30 to-transparent" />

              <span className="pointer-events-none absolute left-3.5 top-3.5 rounded-md bg-[#C8FF00] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#050505]">
                {tool.badge}
              </span>

              <div className="pointer-events-none absolute inset-x-4 bottom-4">
                <h3 className="font-display text-base font-bold leading-snug text-white sm:text-lg">
                  {tool.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                  {tool.subtitle}
                </p>
              </div>
            </div>

            <div className="flex w-full items-center justify-between border-t border-[#222224] bg-[#0b0b0d] px-4 py-3 text-xs font-semibold text-zinc-200 group-hover:text-[#C8FF00] transition-colors">
              <span>Open editor</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
