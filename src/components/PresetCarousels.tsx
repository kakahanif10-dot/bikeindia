import { useRef, useState } from 'react';
import {
  AlignJustify,
  ArrowLeft,
  ArrowRight,
  Cloud,
  CloudLightning,
  CloudRain,
  Leaf,
  Moon,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  CAR_PRESETS,
  STREET_WEATHER_HARLEY_PRESETS,
  UNIVERSE_CAROUSEL_PRESETS,
} from '../data/presets';
import type { MotionPreset } from '../types';
import { LoopingVideo } from './LoopingVideo';

interface PlaceToRideItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  presetId: string;
}

const PLACES_TO_RIDE: PlaceToRideItem[] = [
  {
    id: 'sunset-beach',
    title: 'Sunset beach',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_ad833ecc.png',
    presetId: 'harley-route66',
  },
  {
    id: 'salt-flats',
    title: 'Salt flats',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_ef99b65c.png',
    presetId: 'madmax-sandstorm',
  },
  {
    id: 'moon-surface',
    title: 'Moon surface',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_78b1af41.png',
    presetId: 'interstellar-gargantua',
  },
  {
    id: 'frozen-lake',
    title: 'Frozen lake',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_df58b42c.png',
    presetId: 'arctic-ice-crack',
  },
  {
    id: 'music-festival',
    title: 'Music festival',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_5398329a.png',
    presetId: 'cyberpunk-nightcity',
  },
  {
    id: 'rocky-desert',
    title: 'Rocky desert',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_b6de4257.png',
    presetId: 'madmax-sandstorm',
  },
  {
    id: 'fall-landscape',
    title: 'Fall landscape',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_271b369d.png',
    presetId: 'initial-d-akina',
  },
  {
    id: 'blocky-biome',
    title: 'Blocky biome',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_6c2be367.png',
    presetId: 'fortnite-tilted',
  },
  {
    id: 'battle-island',
    title: 'Battle island',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_6b9206a9.png',
    presetId: 'fortnite-tilted',
  },
  {
    id: 'car-garage',
    title: 'Car garage',
    subtitle: 'Ride here',
    image: '/assets/aistudio/image_3d3e9040.png',
    presetId: 'gta-vinewood',
  },
];

function PlacesToRideRow({
  onSelectPreset,
}: {
  onSelectPreset: (preset: MotionPreset) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);

  const scrollByCards = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(300, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: 'smooth',
    });
  };

  const handleSelectPlace = (place: PlaceToRideItem) => {
    setActivePlaceId(place.id);
    const matched =
      CAR_PRESETS.find((p) => p.id === place.presetId) || CAR_PRESETS[0];
    onSelectPreset(matched);
  };

  return (
    <div id="places-to-ride" className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            style={{ fontFamily: '"Michroma", var(--font-display)' }}
            className="text-xl font-normal uppercase tracking-[0.06em] text-chrome sm:text-[26px]"
          >
            Places to ride
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Tap one and Background Swap opens with it picked.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => scrollByCards('prev')}
            aria-label="Scroll Places to ride left"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#0b0b0d] text-zinc-300 transition-colors hover:border-white/45 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards('next')}
            aria-label="Scroll Places to ride right"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#0b0b0d] text-zinc-300 transition-colors hover:border-white/45 hover:text-white cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Track — Clean Portrait Image Cards matching reference */}
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar"
      >
        {PLACES_TO_RIDE.map((place) => {
          const isActive = activePlaceId === place.id;
          return (
            <button
              key={place.id}
              type="button"
              onClick={() => handleSelectPlace(place)}
              className="group w-[205px] shrink-0 snap-start text-left focus:outline-none cursor-pointer sm:w-[228px] lg:w-[240px]"
            >
              <div
                className={`relative aspect-[9/14] w-full overflow-hidden rounded-[14px] bg-[#111113] transition-all duration-200 ${
                  isActive
                    ? 'ring-2 ring-[#C8FF00] shadow-[0_0_24px_rgba(200,255,0,0.2)]'
                    : 'ring-1 ring-white/5 group-hover:ring-white/25'
                }`}
              >
                <img
                  src={place.image}
                  alt={place.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-3">
                <h3
                  className={`text-[13.5px] font-bold leading-snug transition-colors ${
                    isActive
                      ? 'text-[#C8FF00]'
                      : 'text-white group-hover:text-[#C8FF00]'
                  }`}
                >
                  {place.title}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-zinc-400">
                  {place.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface LightWeatherItem {
  id: string;
  title: string;
  kind: 'Light' | 'Weather';
  image: string;
  presetId: string;
  icon: 'sun' | 'moon' | 'snow' | 'fog' | 'lightning' | 'rain' | 'horizon-up' | 'horizon-down' | 'leaf' | 'cloud';
}

const LIGHT_AND_WEATHER_ITEMS: LightWeatherItem[] = [
  {
    id: 'sunset-with-sun',
    title: 'Sunset with Sun',
    kind: 'Light',
    image: '/assets/aistudio/image_7a3a100c.png',
    presetId: 'harley-route66',
    icon: 'sun',
  },
  {
    id: 'night',
    title: 'Night',
    kind: 'Light',
    image: '/assets/aistudio/image_722ce6ae.png',
    presetId: 'ghost-rider-freeway',
    icon: 'moon',
  },
  {
    id: 'snow',
    title: 'Snow',
    kind: 'Weather',
    image: '/assets/aistudio/image_188abe1e.png',
    presetId: 'arctic-ice-crack',
    icon: 'snow',
  },
  {
    id: 'fog',
    title: 'Fog',
    kind: 'Weather',
    image: '/assets/aistudio/image_128e312a.png',
    presetId: 'soa-coastal-fog',
    icon: 'fog',
  },
  {
    id: 'moonlit',
    title: 'Moonlit',
    kind: 'Light',
    image: '/assets/aistudio/image_b8cfbe45.png',
    presetId: 'interstellar-gargantua',
    icon: 'moon',
  },
  {
    id: 'lightning-storm',
    title: 'Lightning Storm',
    kind: 'Weather',
    image: '/assets/aistudio/image_ef78c38e.png',
    presetId: 'ghost-rider-freeway',
    icon: 'lightning',
  },
  {
    id: 'golden-hour',
    title: 'Golden Hour',
    kind: 'Light',
    image: '/assets/aistudio/image_84836cb3.png',
    presetId: 'harley-route66',
    icon: 'sun',
  },
  {
    id: 'rain',
    title: 'Rain',
    kind: 'Weather',
    image: '/assets/aistudio/image_df1c49f8.png',
    presetId: 'cyberpunk-nightcity',
    icon: 'rain',
  },
  {
    id: 'blue-hour',
    title: 'Blue Hour',
    kind: 'Light',
    image: '/assets/aistudio/image_321f8138.png',
    presetId: 'monaco-f1-marina',
    icon: 'horizon-up',
  },
  {
    id: 'fall',
    title: 'Fall',
    kind: 'Weather',
    image: '/assets/aistudio/image_0932c2d1.png',
    presetId: 'initial-d-akina',
    icon: 'leaf',
  },
  {
    id: 'bright-noon',
    title: 'Bright Noon',
    kind: 'Light',
    image: '/assets/aistudio/image_2103b337.png',
    presetId: 'monaco-f1-marina',
    icon: 'sun',
  },
  {
    id: 'overcast',
    title: 'Overcast',
    kind: 'Weather',
    image: '/assets/aistudio/image_29ef58a0.png',
    presetId: 'soa-coastal-fog',
    icon: 'cloud',
  },
  {
    id: 'sunrise',
    title: 'Sunrise',
    kind: 'Light',
    image: '/assets/aistudio/image_f21c17fb.png',
    presetId: 'harley-route66',
    icon: 'horizon-up',
  },
  {
    id: 'sunset-glow',
    title: 'Sunset Glow',
    kind: 'Light',
    image: '/assets/aistudio/image_e6487db7.png',
    presetId: 'harley-route66',
    icon: 'horizon-down',
  },
];

function renderLightWeatherIcon(icon: LightWeatherItem['icon']) {
  const cls = 'h-3.5 w-3.5 stroke-[1.9]';
  switch (icon) {
    case 'sun':
      return <Sun className={cls} aria-hidden="true" />;
    case 'moon':
      return <Moon className={cls} aria-hidden="true" />;
    case 'snow':
      return <Snowflake className={cls} aria-hidden="true" />;
    case 'fog':
      return <AlignJustify className={cls} aria-hidden="true" />;
    case 'lightning':
      return <CloudLightning className={cls} aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={cls} aria-hidden="true" />;
    case 'horizon-up':
      return <Sunrise className={cls} aria-hidden="true" />;
    case 'horizon-down':
      return <Sunset className={cls} aria-hidden="true" />;
    case 'leaf':
      return <Leaf className={cls} aria-hidden="true" />;
    case 'cloud':
      return <Cloud className={cls} aria-hidden="true" />;
  }
}

function LightAndWeatherRow({
  onSelectPreset,
}: {
  onSelectPreset: (preset: MotionPreset) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [selectedLightId, setSelectedLightId] = useState<string | null>(null);
  const [selectedWeatherId, setSelectedWeatherId] = useState<string | null>(null);

  const scrollByCards = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(300, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: 'smooth',
    });
  };

  const handleSelectItem = (item: LightWeatherItem) => {
    if (item.kind === 'Light') {
      setSelectedLightId((prev) => (prev === item.id ? null : item.id));
    } else {
      setSelectedWeatherId((prev) => (prev === item.id ? null : item.id));
    }
    const matched =
      CAR_PRESETS.find((p) => p.id === item.presetId) || CAR_PRESETS[0];
    onSelectPreset(matched);
  };

  return (
    <div id="light-and-weather" className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            style={{ fontFamily: '"Michroma", var(--font-display)' }}
            className="text-xl font-normal uppercase tracking-[0.06em] text-chrome sm:text-[26px]"
          >
            Light and weather
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            One real clip, every look. Mix one of each: sunset while it snows, night in the rain.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => scrollByCards('prev')}
            aria-label="Scroll Light and weather left"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#0b0b0d] text-zinc-300 transition-colors hover:border-white/45 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards('next')}
            aria-label="Scroll Light and weather right"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#0b0b0d] text-zinc-300 transition-colors hover:border-white/45 hover:text-white cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Track — Light & Weather Portrait Cards matching reference */}
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar"
      >
        {LIGHT_AND_WEATHER_ITEMS.map((item) => {
          const isSelected =
            item.kind === 'Light'
              ? selectedLightId === item.id
              : selectedWeatherId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectItem(item)}
              aria-pressed={isSelected}
              className="group w-[205px] shrink-0 snap-start text-left focus:outline-none cursor-pointer sm:w-[228px] lg:w-[240px]"
            >
              <div
                className={`relative aspect-[9/14] w-full overflow-hidden rounded-[14px] bg-[#111113] transition-all duration-200 ${
                  isSelected
                    ? 'ring-2 ring-[#C8FF00] shadow-[0_0_24px_rgba(200,255,0,0.2)]'
                    : 'ring-1 ring-white/5 group-hover:ring-white/25'
                }`}
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                {/* Bottom-left translucent circular icon badge matching reference */}
                <span
                  className={`pointer-events-none absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
                    isSelected
                      ? 'border-[#C8FF00] bg-[#C8FF00] text-[#050505]'
                      : 'border-white/20 bg-black/45 text-white'
                  }`}
                >
                  {renderLightWeatherIcon(item.icon)}
                </span>
              </div>
              <div className="mt-3">
                <h3
                  className={`text-[13.5px] font-bold leading-snug transition-colors ${
                    isSelected
                      ? 'text-[#C8FF00]'
                      : 'text-white group-hover:text-[#C8FF00]'
                  }`}
                >
                  {item.title}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-zinc-400">
                  {item.kind}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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
      <PlacesToRideRow onSelectPreset={onSelectPreset} />

      <LightAndWeatherRow onSelectPreset={onSelectPreset} />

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
