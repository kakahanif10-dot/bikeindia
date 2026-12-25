import { memo, useRef, useState } from 'react';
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
import type { OverlookLookId } from '../data/ridefxRecipes';
import type { VehicleType } from '../types';
import { ChromeText } from './ChromeText';

export interface CarouselRecipeSelection {
  recipeId: string;
  lookId?: OverlookLookId;
  placeLabel?: string;
  vehicleType?: VehicleType;
}

interface PlaceToRideItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  recipeId: string;
  vehicleType?: VehicleType;
}

const PLACES_TO_RIDE: PlaceToRideItem[] = [
  {
    id: 'sunset-beach',
    title: 'Sunset beach',
    subtitle: 'Ride here',
    image: '/assets/hd/place-sunset-beach.jpg',
    recipeId: 'sunset-beach-wheelie',
  },
  {
    id: 'salt-flats',
    title: 'Salt flats',
    subtitle: 'Ride here',
    image: '/assets/hd/place-salt-flats.jpg',
    recipeId: 'sunset-beach-wheelie',
  },
  {
    id: 'moon-surface',
    title: 'Moon surface',
    subtitle: 'Ride here',
    image: '/assets/hd/place-moon-surface.jpg',
    recipeId: 'sunset-beach-wheelie',
  },
  {
    id: 'frozen-lake',
    title: 'Frozen lake',
    subtitle: 'Ride here',
    image: '/assets/hd/place-frozen-lake.jpg',
    recipeId: 'fall-overlook',
  },
  {
    id: 'music-festival',
    title: 'Music festival',
    subtitle: 'Ride here',
    image: '/assets/hd/place-music-festival.jpg',
    recipeId: 'truck-night-garage',
  },
  {
    id: 'rocky-desert',
    title: 'Rocky desert',
    subtitle: 'Ride here',
    image: '/assets/hd/place-rocky-desert.jpg',
    recipeId: 'sunset-beach-wheelie',
  },
  {
    id: 'fall-landscape',
    title: 'Fall landscape',
    subtitle: 'Ride here',
    image: '/assets/hd/place-fall-landscape.jpg',
    recipeId: 'fall-overlook',
  },
  {
    id: 'blocky-biome',
    title: 'Blocky biome',
    subtitle: 'Ride here',
    image: '/assets/hd/place-blocky-biome.jpg',
    recipeId: 'fall-overlook',
  },
  {
    id: 'battle-island',
    title: 'Battle island',
    subtitle: 'Ride here',
    image: '/assets/hd/place-battle-island.jpg',
    recipeId: 'fall-overlook',
  },
  {
    id: 'car-garage',
    title: 'Car garage',
    subtitle: 'Ride here',
    image: '/assets/hd/place-car-garage-hd.jpg',
    recipeId: 'truck-night-garage',
    vehicleType: 'car',
  },
];

function PlacesToRideRow({
  onSelectRecipe,
}: {
  onSelectRecipe: (selection: CarouselRecipeSelection) => void;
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
    onSelectRecipe({
      recipeId: place.recipeId,
      placeLabel: place.title,
      vehicleType: place.vehicleType,
    });
  };

  return (
    <div id="places-to-ride" className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[34px] leading-none sm:text-[52px] lg:text-[64px]">
            <ChromeText
              text="PLACES TO RIDE"
              chromeWeight="hero"
              withGlint
              stretchX={1.28}
              stretchY={1.02}
              letterSpacing={4.2}
              wordSpacing={18}
              fontSize={52}
              viewBoxWidth={960}
              viewBoxHeight={78}
              glintX={20}
              glintY={21}
              glintScale={0.84}
            />
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Tap one and Background Swap opens with it picked.
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 sm:flex">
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
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 touch-scroll-x no-scrollbar sm:gap-4"
      >
        {PLACES_TO_RIDE.map((place) => {
          const isActive = activePlaceId === place.id;
          return (
            <button
              key={place.id}
              type="button"
              onClick={() => handleSelectPlace(place)}
              className="group w-[62vw] max-w-[232px] shrink-0 snap-start text-left focus:outline-none cursor-pointer sm:w-[228px] sm:max-w-none lg:w-[240px]"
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
                  className="h-full w-full object-cover media-hdr transition-transform duration-500 ease-out group-hover:scale-[1.04]"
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
  lookId: OverlookLookId;
  icon: 'sun' | 'moon' | 'snow' | 'fog' | 'lightning' | 'rain' | 'horizon-up' | 'horizon-down' | 'leaf' | 'cloud';
}

const LIGHT_AND_WEATHER_ITEMS: LightWeatherItem[] = [
  {
    id: 'sunset-with-sun',
    title: 'Sunset with Sun',
    kind: 'Light',
    image: '/assets/hd/lw-sunset-sun.jpg',
    lookId: 'sunset',
    icon: 'sun',
  },
  {
    id: 'night',
    title: 'Night',
    kind: 'Light',
    image: '/assets/hd/lw-night.jpg',
    lookId: 'night',
    icon: 'moon',
  },
  {
    id: 'snow',
    title: 'Snow',
    kind: 'Weather',
    image: '/assets/hd/lw-snow.jpg',
    lookId: 'snow',
    icon: 'snow',
  },
  {
    id: 'fog',
    title: 'Fog',
    kind: 'Weather',
    image: '/assets/hd/lw-fog.jpg',
    lookId: 'snow',
    icon: 'fog',
  },
  {
    id: 'moonlit',
    title: 'Moonlit',
    kind: 'Light',
    image: '/assets/hd/lw-moonlit.jpg',
    lookId: 'night',
    icon: 'moon',
  },
  {
    id: 'lightning-storm',
    title: 'Lightning Storm',
    kind: 'Weather',
    image: '/assets/hd/lw-lightning-storm.jpg',
    lookId: 'storm',
    icon: 'lightning',
  },
  {
    id: 'golden-hour',
    title: 'Golden Hour',
    kind: 'Light',
    image: '/assets/hd/lw-golden-hour.jpg',
    lookId: 'sunset',
    icon: 'sun',
  },
  {
    id: 'rain',
    title: 'Rain',
    kind: 'Weather',
    image: '/assets/hd/lw-rain.jpg',
    lookId: 'storm',
    icon: 'rain',
  },
  {
    id: 'blue-hour',
    title: 'Blue Hour',
    kind: 'Light',
    image: '/assets/hd/lw-blue-hour.jpg',
    lookId: 'night',
    icon: 'horizon-up',
  },
  {
    id: 'fall',
    title: 'Fall',
    kind: 'Weather',
    image: '/assets/hd/lw-fall.jpg',
    lookId: 'sunset',
    icon: 'leaf',
  },
  {
    id: 'bright-noon',
    title: 'Bright Noon',
    kind: 'Light',
    image: '/assets/hd/lw-bright-noon.jpg',
    lookId: 'sunset',
    icon: 'sun',
  },
  {
    id: 'overcast',
    title: 'Overcast',
    kind: 'Weather',
    image: '/assets/hd/lw-overcast.jpg',
    lookId: 'storm',
    icon: 'cloud',
  },
  {
    id: 'sunrise',
    title: 'Sunrise',
    kind: 'Light',
    image: '/assets/hd/lw-sunrise.jpg',
    lookId: 'sunset',
    icon: 'horizon-up',
  },
  {
    id: 'sunset-glow',
    title: 'Sunset Glow',
    kind: 'Light',
    image: '/assets/hd/lw-sunset-glow.jpg',
    lookId: 'sunset',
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
  onSelectRecipe,
}: {
  onSelectRecipe: (selection: CarouselRecipeSelection) => void;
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
    onSelectRecipe({
      recipeId: 'one-overlook-four-looks',
      lookId: item.lookId,
      placeLabel: item.title,
    });
  };

  return (
    <div id="light-and-weather" className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[32px] leading-none sm:text-[48px] lg:text-[60px]">
            <ChromeText
              text="LIGHT AND WEATHER"
              chromeWeight="hero"
              withGlint
              stretchX={1.28}
              stretchY={1.02}
              letterSpacing={4.2}
              wordSpacing={18}
              fontSize={52}
              viewBoxWidth={1160}
              viewBoxHeight={78}
              glintX={20}
              glintY={21}
              glintScale={0.84}
            />
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            One real clip, every look. Mix one of each: sunset while it snows, night in the rain.
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 sm:flex">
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
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 touch-scroll-x no-scrollbar sm:gap-4"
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
              className="group w-[62vw] max-w-[232px] shrink-0 snap-start text-left focus:outline-none cursor-pointer sm:w-[228px] sm:max-w-none lg:w-[240px]"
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
                  className="h-full w-full object-cover media-hdr transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                {/* Bottom-left translucent circular icon badge matching reference */}
                <span
                  className={`pointer-events-none absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? 'border-[#C8FF00] bg-[#C8FF00] text-[#050505]'
                      : 'border-white/20 bg-black/60 text-white'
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

interface PresetCarouselsProps {
  onSelectRecipe: (selection: CarouselRecipeSelection) => void;
}

export const PresetCarousels = memo(function PresetCarousels({
  onSelectRecipe,
}: PresetCarouselsProps) {
  return (
    <section
      id="scenes"
      className="mx-auto max-w-[1400px] space-y-12 px-4 py-12 sm:space-y-16 sm:px-6 sm:py-16 lg:px-8 lg:py-24"
    >
      <PlacesToRideRow onSelectRecipe={onSelectRecipe} />

      <LightAndWeatherRow onSelectRecipe={onSelectRecipe} />
    </section>
  );
});
