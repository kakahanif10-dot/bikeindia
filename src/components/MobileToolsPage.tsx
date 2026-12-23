import type { OverlookLookId } from '../data/ridefxRecipes';
import type { VehicleType } from '../types';
import { ChromeText } from './ChromeText';

interface MobileToolRow {
  id: string;
  title: string;
  description: string;
  badge?: string;
  image: string;
  recipeId: string;
  vehicleType?: VehicleType;
  lookId?: OverlookLookId;
}

const MOBILE_TOOLS_LIST: MobileToolRow[] = [
  {
    id: 'background-swap',
    title: 'Background Swap',
    description: 'Your bike or vehicle. Anywhere you can imagine.',
    badge: 'TOP',
    image: '/assets/hd/ride-after-hd.jpg',
    recipeId: 'sunset-beach-wheelie',
    vehicleType: 'motorcycle',
  },
  {
    id: 'bike-swap',
    title: 'Bike Swap',
    description: 'Same clip. Whole new bike.',
    image: '/assets/hd/bike-after-hd.jpg',
    recipeId: 'white-bike-to-red-bike',
    vehicleType: 'motorcycle',
  },
  {
    id: 'character-swap',
    title: 'Character Swap',
    description: 'Transform yourself.',
    image: '/assets/hd/character-after-hd.jpg',
    recipeId: 'rider-turned-raider',
    vehicleType: 'motorcycle',
  },
  {
    id: 'lighting-weather',
    title: 'Lighting & Weather',
    description: 'Same spot. Any light, any weather.',
    badge: 'NEW',
    image: '/assets/hd/light-sunset-hd.jpg',
    recipeId: 'one-overlook-four-looks',
    vehicleType: 'motorcycle',
    lookId: 'sunset',
  },
  {
    id: 'car-chase',
    title: 'Car Chase',
    description: 'Pick a chase car or upload your own.',
    badge: 'NEW',
    image: '/assets/hd/police-chase-hd.jpg',
    recipeId: 'beach-cruiser-pursuit',
    vehicleType: 'motorcycle',
  },
  {
    id: 'image-generator',
    title: 'Image Generator',
    description: 'Make any picture in seconds.',
    image: '/assets/hd/place-sunset-beach.jpg',
    recipeId: 'sunset-beach-wheelie',
    vehicleType: 'motorcycle',
  },
];

interface MobileToolsPageProps {
  onSelectTool: (opts: {
    recipeId: string;
    vehicleType?: VehicleType;
    lookId?: OverlookLookId;
  }) => void;
}

export function MobileToolsPage({ onSelectTool }: MobileToolsPageProps) {
  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-12 pt-8 sm:px-6 lg:px-8">
      <h1 className="text-[44px] leading-none sm:text-[62px] lg:text-[72px]">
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
      </h1>

      <div className="mt-5 space-y-3">
        {MOBILE_TOOLS_LIST.map((tool) => (
          <div
            key={tool.id}
            className="flex items-center gap-3 rounded-2xl border border-[#222224] bg-[#0b0b0d] p-2.5"
          >
            <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-[#141416] ring-1 ring-white/10">
              <img
                src={tool.image}
                alt={tool.title}
                loading="eager"
                className="h-full w-full object-cover media-hdr"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-[13.5px] font-bold leading-snug text-white">
                  {tool.title}
                </h2>
                {tool.badge && (
                  <span className="rounded bg-[#C8FF00] px-1.5 py-0.5 font-mono text-[8.5px] font-extrabold uppercase leading-none tracking-wider text-[#050505]">
                    {tool.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-400">
                {tool.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onSelectTool({
                  recipeId: tool.recipeId,
                  vehicleType: tool.vehicleType,
                  lookId: tool.lookId,
                })
              }
              className="shrink-0 rounded-lg bg-white px-3 py-2 text-[11px] font-bold text-[#050505] transition-colors hover:bg-[#C8FF00] cursor-pointer whitespace-nowrap"
            >
              Open editor
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
