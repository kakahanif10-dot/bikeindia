import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import { TOOL_CARDS } from '../data/presets';
import type { ToolCardItem } from '../types';
import { ChromeText } from './ChromeText';
import { LoopingVideo } from './LoopingVideo';

interface ToolCardsRowProps {
  onOpenTool: (tool: ToolCardItem) => void;
}

export const ToolCardsRow = memo(function ToolCardsRow({ onOpenTool }: ToolCardsRowProps) {
  return (
    <section id="tools" className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
      <div>
        <h2 className="text-[44px] leading-none sm:text-[62px] lg:text-[72px]">
          <ChromeText
            text="TOOLS"
            chromeWeight="hero"
            withGlint
            stretchX={1.32}
            stretchY={1.02}
            letterSpacing={4.6}
            wordSpacing={14}
            fontSize={52}
            viewBoxWidth={390}
            viewBoxHeight={78}
            glintX={20}
            glintY={21}
            glintScale={0.86}
          />
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Every one starts with a clip from your phone.
        </p>
      </div>

      {/* Exact 6-card NextWallStreet horizontal tool row */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {TOOL_CARDS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => onOpenTool(tool)}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#222224] bg-[#0d0d0f] text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#C8FF00]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF00] cursor-pointer"
          >
            <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#0b0b0d]">
              <LoopingVideo
                src={tool.videoUrl}
                fallbackSrc={tool.fallbackVideoUrl}
                fallbackFilterClass={tool.fallbackFilterClass}
                priority
                ariaLabel={`${tool.title} looping preview`}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#050505] via-[#050505]/70 to-transparent" />

              {tool.badge && (
                <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-md bg-[#C8FF00] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#050505]">
                  {tool.badge}
                </span>
              )}

              <div className="pointer-events-none absolute inset-x-3 bottom-3">
                <h3 className="font-display text-xs font-extrabold uppercase leading-tight tracking-tight text-white sm:text-[13px]">
                  {tool.title}
                </h3>
                <p className="mt-1 hidden line-clamp-2 text-[11px] leading-snug text-zinc-300 sm:block">
                  {tool.subtitle}
                </p>
              </div>
            </div>

            <div className="flex w-full items-center justify-between border-t border-[#1e1e22] bg-[#09090b] px-3 py-2.5 text-[11px] font-semibold text-zinc-200 group-hover:text-[#C8FF00] transition-colors">
              <span>Open editor</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
});
