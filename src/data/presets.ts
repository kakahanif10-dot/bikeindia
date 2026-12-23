import type {
  AspectRatioOption,
  HeroDemoPair,
  MotionPreset,
  PricingPlan,
  ShowcaseItem,
  ToolCardItem,
  VehicleType,
} from '../types';

// 1. MASTER REALISM ANCHOR — universal V2V geometry lock for CARS, CABRIOLETS, AND MOVING HARLEY-DAVIDSON / CRUISER MOTORCYCLES
export const MASTER_REALISM_PREFIX =
  'Unedited raw candid smartphone video-to-video footage shot handheld on a wide f/2.2 lens from a real rolling chase vehicle or bystander. Strictly preserve 100% of the exact moving real-world vehicle from the input clip frame-by-frame—whether car, open-top cabriolet, or moving motorcycle/Harley-Davidson cruiser: identical chassis, body paint, clearcoat reflections, convertible soft-top mechanism, chrome exhaust pipes, V-twin engine block, leather saddlebags, windshield fairing, handlebars, mag or spoked wheels rotating naturally with zero spoke distortion, license plate area, decals, passengers, and rider jacket/helmet locked cleanly in place. ';

export const MASTER_REALISM_SUFFIX =
  ' Render the replaced surrounding environment as raw, physically grounded real-world footage—ZERO Hollywood color grading, ZERO teal-and-orange cinema filters, ZERO studio lighting, ZERO glossy CGI sheen. Authentic flat daylight, overcast coastal fog, desert sunset haze, or real sodium-vapor streetlight color balance at night, natural motion blur, uneven asphalt, road grit, and candid smartphone optics so viewers genuinely ask "Wait, is this real?"';

// 2. STRICT NEGATIVE PROMPT — sent to WaveSpeedAI Kling V2V / Wan V2V negative_prompt field
export const STRICT_NEGATIVE_PROMPT =
  'Hollywood color grading, teal and orange filter, studio lighting, glossy CGI sheen, anime style, 2d cartoon, cel-shaded, comic book, illustration, drawing, painting, plastic render, deformed wheels, wheel morphing, spoked rim distortion, warped exhaust pipes, warped motorcycle forks, altered V-twin engine, melted saddlebags, distorted rider helmet, warped car body, altered paint color, changed headlights, blurry, low resolution, flicker, temporal jitter, morphing, distorted geometry, watermark, text';

// Fast-start web-optimized H.264 MP4 loops (zero audio, moov at byte 0, 691KB–1.2MB each)
export const DEMO_VIDEOS = {
  sunsetBefore: '/demos/fast/sunset-before.mp4',
  sunsetAfter: '/demos/fast/sunset-after.mp4',
  snowBefore: '/demos/fast/snow-before.mp4',
  snowAfter: '/demos/fast/snow-after.mp4',
  policeChase: '/demos/fast/police-chase.mp4',
  bikeAfter: '/demos/fast/bike-after.mp4',
  lightingSunset: '/demos/fast/lighting-sunset.mp4',
  characterAfter: '/demos/fast/character-after.mp4',
  beforeCabriolet: '/demos/fast/cabriolet.mp4',
  afterCabriolet: '/demos/fast/cabriolet.mp4',
  beforeHarley: '/demos/fast/harley.mp4',
  afterHarley: '/demos/fast/harley.mp4',
  truckNightGarage: '/assets/aistudio/car-after_8c0d0ae0.mp4',
} as const;

// Legacy still paths retained strictly for backward-compatible order records
export const GENERATED_MEDIA = {
  beforeCivic: '/src/assets/images/before_driveway_civic_1797955140534.jpg',
  beforeMustang: '/src/assets/images/before_driveway_mustang_1797955140791.jpg',
  beforeM3: '/src/assets/images/before_driveway_m3_1797955142832.jpg',
  aotShiganshina: '/src/assets/images/raw_aot_wall_1797959764412.jpg',
  onePieceSunny: '/src/assets/images/raw_onepiece_sunny_1797959767128.jpg',
  narutoHokage: '/src/assets/images/raw_naruto_hokage_1797959764812.jpg',
  jjkShibuya: '/src/assets/images/raw_jjk_shibuya_1797959766967.jpg',
  demonSlayerCastle: '/src/assets/images/raw_ds_castle_1797959767134.jpg',
  fortniteTilted: '/src/assets/images/raw_fortnite_tilted_1797959781572.jpg',
  gtavVinewood: '/src/assets/images/raw_vinewood_fix_1797959805092.jpg',
  initialDAkina: '/src/assets/images/raw_initiald_akina_1797959784546.jpg',
  cyberpunkKoi: '/src/assets/images/raw_cyberpunk_koi_1797959787355.jpg',
  nfsPalmBridge: '/src/assets/images/raw_nfs_palmbridge_1797959784889.jpg',
  ffVault: '/src/assets/images/raw_ff_vault_1797959806818.jpg',
  arcticIce: '/src/assets/images/raw_arctic_ice_1797959807388.jpg',
  monacoF1: '/src/assets/images/raw_monaco_f1_1797959804743.jpg',
  interstellarBh: '/src/assets/images/raw_interstellar_bh_1797959807960.jpg',
  madmaxCitadel: '/src/assets/images/raw_madmax_citadel_1797959811691.jpg',
} as const;

export const HERO_DEMO_PAIRS: HeroDemoPair[] = [
  {
    id: 'hero-sunset-beach',
    label: 'Sunset Beach',
    newUniverse: 'Sunset Beach',
    presetId: 'harley-route66',
    vehicleType: 'motorcycle',
    beforeVideoUrl: DEMO_VIDEOS.sunsetBefore,
    beforeFallbackUrl: DEMO_VIDEOS.sunsetBefore,
    afterVideoUrl: DEMO_VIDEOS.sunsetAfter,
    afterFallbackUrl: DEMO_VIDEOS.sunsetAfter,
  },
  {
    id: 'hero-snow-blizzard',
    label: 'Snow Blizzard',
    newUniverse: 'Snow Blizzard',
    presetId: 'arctic-ice-crack',
    vehicleType: 'motorcycle',
    beforeVideoUrl: DEMO_VIDEOS.snowBefore,
    beforeFallbackUrl: DEMO_VIDEOS.snowBefore,
    afterVideoUrl: DEMO_VIDEOS.snowAfter,
    afterFallbackUrl: DEMO_VIDEOS.snowAfter,
  },
  {
    id: 'hero-cabriolet-monaco',
    label: 'BMW 430i Convertible',
    newUniverse: 'Monaco F1 Harbor',
    presetId: 'monaco-f1-marina',
    vehicleType: 'car',
    beforeVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    beforeFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterVideoUrl: DEMO_VIDEOS.afterCabriolet,
    afterFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackFilterClass: 'contrast-[1.12] saturate-[1.22] brightness-[1.03]',
  },
  {
    id: 'hero-harley-route66',
    label: 'Harley-Davidson',
    newUniverse: 'Route 66 Sunset',
    presetId: 'harley-route66',
    vehicleType: 'motorcycle',
    beforeVideoUrl: DEMO_VIDEOS.beforeHarley,
    beforeFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterVideoUrl: DEMO_VIDEOS.afterHarley,
    afterFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackFilterClass: 'sepia-[0.28] contrast-[1.15] saturate-[1.35] brightness-[1.06]',
  },
];

export const TOOL_CARDS: ToolCardItem[] = [
  {
    id: 'BACKGROUND SWAP',
    title: 'BACKGROUND SWAP',
    subtitle: 'Your ride, anywhere. Every move stays the same.',
    defaultPresetId: 'harley-route66',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.sunsetAfter,
    fallbackVideoUrl: DEMO_VIDEOS.sunsetAfter,
  },
  {
    id: 'CAR CHASE',
    title: 'CAR CHASE',
    subtitle: 'Pick a chase car or upload your own.',
    badge: 'NEW',
    defaultPresetId: 'fast-furious-vault',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.policeChase,
    fallbackVideoUrl: DEMO_VIDEOS.policeChase,
  },
  {
    id: 'BIKE SWAP',
    title: 'BIKE SWAP',
    subtitle: 'Same clip. Whole new bike.',
    defaultPresetId: 'harley-route66',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.bikeAfter,
    fallbackVideoUrl: DEMO_VIDEOS.bikeAfter,
  },
  {
    id: 'WEATHER',
    title: 'WEATHER',
    subtitle: 'Ride through snow, rain or fog.',
    badge: 'NEW',
    defaultPresetId: 'arctic-ice-crack',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.snowAfter,
    fallbackVideoUrl: DEMO_VIDEOS.snowAfter,
  },
  {
    id: 'LIGHTING',
    title: 'LIGHTING',
    subtitle: 'Give your ride a golden sunset.',
    badge: 'NEW',
    defaultPresetId: 'gta-vinewood',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.lightingSunset,
    fallbackVideoUrl: DEMO_VIDEOS.lightingSunset,
  },
  {
    id: 'CHARACTER SWAP',
    title: 'CHARACTER SWAP',
    subtitle: 'Film yourself once. Become anyone on the ride.',
    defaultPresetId: 'fortnite-tilted',
    defaultVehicle: 'motorcycle',
    videoUrl: DEMO_VIDEOS.characterAfter,
    fallbackVideoUrl: DEMO_VIDEOS.characterAfter,
  },
];

export const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'sc-sunset-beach',
    title: 'Street Wheelie → Sunset Beach',
    shortLabel: 'Wheelie · Sunset Beach',
    tool: 'UNIVERSE SWAP',
    vehicleLabel: 'Bike / Motorcycle',
    vehicleType: 'motorcycle',
    presetId: 'harley-route66',
    promptSummary:
      'Exact rider posture, helmet, spinning spoked wheels, and purple frame locked seamlessly while swapping an overcast road into glowing ocean waves & palm trees at sunset.',
    beforeVideoUrl: DEMO_VIDEOS.sunsetBefore,
    beforeFallbackUrl: DEMO_VIDEOS.sunsetBefore,
    afterVideoUrl: DEMO_VIDEOS.sunsetAfter,
    afterFallbackUrl: DEMO_VIDEOS.sunsetAfter,
  },
  {
    id: 'sc-snow-blizzard',
    title: 'Dry Street → Snow Blizzard',
    shortLabel: 'Wheelie · Snow Blizzard',
    tool: 'WEATHER & LIGHT',
    vehicleLabel: 'Bike / Motorcycle',
    vehicleType: 'motorcycle',
    presetId: 'arctic-ice-crack',
    promptSummary:
      'Every frame of the dry desert street wheelie transformed into falling winter snow, icy wet asphalt reflections, and snow-covered trees and rooftops.',
    beforeVideoUrl: DEMO_VIDEOS.snowBefore,
    beforeFallbackUrl: DEMO_VIDEOS.snowBefore,
    afterVideoUrl: DEMO_VIDEOS.snowAfter,
    afterFallbackUrl: DEMO_VIDEOS.snowAfter,
  },
  {
    id: 'sc-police-chase',
    title: 'Overcast Wheelie → Police Cruiser Pursuit',
    shortLabel: 'Wheelie · Police Chase',
    tool: 'CAR CHASE',
    vehicleLabel: 'Bike / Motorcycle',
    vehicleType: 'motorcycle',
    presetId: 'fast-furious-vault',
    promptSummary:
      'Same exact wheelie angle, rider posture, and wet asphalt tracked live while inserting a flashing police interceptor SUV rolling alongside.',
    beforeVideoUrl: DEMO_VIDEOS.sunsetBefore,
    beforeFallbackUrl: DEMO_VIDEOS.sunsetBefore,
    afterVideoUrl: DEMO_VIDEOS.policeChase,
    afterFallbackUrl: DEMO_VIDEOS.policeChase,
  },
  {
    id: 'sc-cabriolet-monaco',
    title: 'BMW 430i Cabriolet → Monaco F1 Harbor',
    shortLabel: 'BMW 430i · Monaco F1',
    tool: 'DEALERSHIP COMMERCIAL',
    vehicleLabel: 'Car / Cabriolet',
    vehicleType: 'car',
    presetId: 'monaco-f1-marina',
    promptSummary:
      'Top-down convertible geometry locked frame-by-frame while swapping Jakarta street traffic for Monaco Fairmont curbs & harbor sunlight.',
    beforeVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    beforeFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterVideoUrl: DEMO_VIDEOS.afterCabriolet,
    afterFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackFilterClass: 'contrast-[1.12] saturate-[1.22] brightness-[1.03]',
  },
  {
    id: 'sc-harley-route66',
    title: 'Harley Street Glide → Route 66 Sunset',
    shortLabel: 'Harley Glide · Route 66',
    tool: 'CAR & HARLEY CHASE',
    vehicleLabel: 'Harley Cruiser',
    vehicleType: 'motorcycle',
    presetId: 'harley-route66',
    promptSummary:
      'Chrome exhaust, V-twin block, fairing, and rolling wheels locked through raw desert golden-hour haze along Monument Valley highway.',
    beforeVideoUrl: DEMO_VIDEOS.beforeHarley,
    beforeFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterVideoUrl: DEMO_VIDEOS.afterHarley,
    afterFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackFilterClass: 'sepia-[0.28] contrast-[1.15] saturate-[1.35] brightness-[1.06]',
  },
  {
    id: 'sc-cabriolet-aot',
    title: 'Open-Top Roll → Shiganshina Wall',
    shortLabel: 'Cabriolet · Wall Maria',
    tool: 'UNIVERSE SWAP',
    vehicleLabel: 'Car / Cabriolet',
    vehicleType: 'car',
    presetId: 'aot-shiganshina',
    promptSummary:
      'Exact white paint and red leather interior preserved while replacing urban trees with 50-meter brick Wall Maria and steaming Colossal Titan.',
    beforeVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    beforeFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackFilterClass: 'contrast-[1.12] saturate-[0.82] sepia-[0.22]',
  },
  {
    id: 'sc-harley-soa',
    title: 'Night Cruise → Coastal Highway Fog',
    shortLabel: 'Harley · Coastal Fog',
    tool: 'WEATHER & LIGHT',
    vehicleLabel: 'Harley Cruiser',
    vehicleType: 'motorcycle',
    presetId: 'soa-coastal-fog',
    promptSummary:
      'Rolling dark bagger locked smoothly while dense Pacific coastal mist and overcast gray cliffs replace humid city streetlights.',
    beforeVideoUrl: DEMO_VIDEOS.beforeHarley,
    beforeFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterVideoUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackFilterClass: 'saturate-[0.52] contrast-[1.14] brightness-[0.96]',
  },
  {
    id: 'sc-harley-ghost',
    title: 'Bagger Chase → Midnight Hellfire Freeway',
    shortLabel: 'Harley · Hellfire',
    tool: 'CAR & HARLEY CHASE',
    vehicleLabel: 'Harley Cruiser',
    vehicleType: 'motorcycle',
    presetId: 'ghost-rider-freeway',
    promptSummary:
      'Real cruiser silhouette and rider posture retained while scorched asphalt sparks and ember reflections light up the rear fenders.',
    beforeVideoUrl: DEMO_VIDEOS.beforeHarley,
    beforeFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterVideoUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackUrl: DEMO_VIDEOS.beforeHarley,
    afterFallbackFilterClass: 'contrast-[1.22] saturate-[1.45] hue-rotate-[-22deg]',
  },
  {
    id: 'sc-cabriolet-arctic',
    title: 'Street Cruise → Arctic Cracked Blue Ice',
    shortLabel: 'Cabriolet · Arctic Ice',
    tool: 'WEATHER & LIGHT',
    vehicleLabel: 'Car / Cabriolet',
    vehicleType: 'car',
    presetId: 'arctic-ice-crack',
    promptSummary:
      'Same moving chassis swapped onto scratched frozen lake ice with deep white spiderweb stress cracks and flat winter haze.',
    beforeVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    beforeFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackUrl: DEMO_VIDEOS.beforeCabriolet,
    afterFallbackFilterClass: 'saturate-[0.72] hue-rotate-[175deg] contrast-[1.08] brightness-[1.04]',
  },
];

export const CAR_PRESETS: MotionPreset[] = [
  // --- ROW 1: UNIVERSES TO DRIVE (6 Anime & Gaming Live-Action presets) ---
  {
    id: 'aot-shiganshina',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'Attack on Titan: Shiganshina Wall',
    name: 'Attack on Titan: Shiganshina Wall',
    shortName: 'Shiganshina',
    badge: 'VIRAL #1',
    tagline: 'Candid afternoon street shot with Wall Maria & Colossal Titan in haze.',
    scenePrompt:
      'Raw afternoon street-level handheld smartphone footage tracking the real moving vehicle along a weathered European stone wall with brake dust, cracked cobblestones, and weeds in the curb cracks; towering 50-meter brick Wall Maria rises behind with the massive steaming Colossal Titan peering over the top edge against a slightly overcast, hazy late-afternoon sky.',
    videoUrl: DEMO_VIDEOS.truckNightGarage,
    fallbackVideoUrl: DEMO_VIDEOS.truckNightGarage,
    previewImage: GENERATED_MEDIA.aotShiganshina,
    durationSec: 6,
  },
  {
    id: 'one-piece-grandline',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'One Piece: Thousand Sunny Deck',
    name: 'One Piece: Thousand Sunny Deck',
    shortName: 'Thousand Sunny',
    badge: 'HOT',
    tagline: 'Eye-level phone clip on weathered oak planks & carved lion bow.',
    scenePrompt:
      'Casual eye-level handheld smartphone footage on the weathered, sun-bleached oak planks of a massive wooden ship deck where the real vehicle rests beside thick frayed hemp ropes; giant carved wooden lion figurehead and bright, slightly overexposed midday ocean glare in the background.',
    videoUrl: DEMO_VIDEOS.bikeAfter,
    fallbackVideoUrl: DEMO_VIDEOS.bikeAfter,
    previewImage: GENERATED_MEDIA.onePieceSunny,
    durationSec: 6,
  },
  {
    id: 'naruto-konoha',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'Naruto: Hokage Rock Monument',
    name: 'Naruto: Hokage Rock Monument',
    shortName: 'Hokage Rock',
    badge: 'ICONIC',
    tagline: 'Tourist street clip in a narrow Japanese alley beneath Hokage Rock haze.',
    scenePrompt:
      'Unedited daytime tourist-style handheld smartphone footage rolling behind the real vehicle in a narrow everyday Japanese town alley lined with utility poles, tangled overhead power lines, and vending machines; the colossal weathered stone Hokage faces carved into the forested mountain cliff rise naturally through midday atmospheric haze behind.',
    videoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackFilterClass: 'sepia-[0.14] contrast-[1.08] saturate-[1.12]',
    previewImage: GENERATED_MEDIA.narutoHokage,
    durationSec: 6,
  },
  {
    id: 'jjk-shibuya',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'Jujutsu Kaisen: Shibuya Curtain & Crater',
    name: 'Jujutsu Kaisen: Shibuya Curtain & Crater',
    shortName: 'Shibuya Veil',
    tagline: 'Midnight clip with hazards on, curb sparks & dark-purple Veil dome.',
    scenePrompt:
      'Raw midnight handheld smartphone footage rolling across a cracked asphalt intersection in Tokyo beside the real vehicle; faint electric-blue static sparks crackle near the wet curb edge and a towering dark-purple translucent dome barrier stretches up into the misty city night sky above ordinary neon signs.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'hue-rotate-[220deg] saturate-[1.18] contrast-[1.15]',
    previewImage: GENERATED_MEDIA.jjkShibuya,
    durationSec: 6,
  },
  {
    id: 'demon-slayer-wisteria',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'Demon Slayer: Infinity Castle Escher Void',
    name: 'Demon Slayer: Infinity Castle Escher Void',
    shortName: 'Infinity Castle',
    badge: 'NEW',
    tagline: 'Dim-light phone clip on worn tatami & lanterns facing upside-down stairs.',
    scenePrompt:
      'Candid dim-light handheld smartphone footage of the real vehicle rolling across worn scuffed wooden tatami floorboards inside a vast, shadowy traditional Japanese wooden hall, lit only by dim warm paper lanterns with surreal upside-down wooden staircases and shoji doors disappearing into the hazy distance.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'sepia-[0.38] contrast-[1.18] brightness-[0.94]',
    previewImage: GENERATED_MEDIA.demonSlayerCastle,
    durationSec: 6,
  },
  {
    id: 'fortnite-tilted',
    category: 'Anime & Gaming Live-Action',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'Fortnite: Tilted Towers & Battle Bus',
    name: 'Fortnite: Tilted Towers & Battle Bus',
    shortName: 'Tilted Towers',
    tagline: 'Midday sidewalk clip past clocktower, distant storm wall & floating bus.',
    scenePrompt:
      'Casual midday sidewalk handheld smartphone footage beside the real vehicle rolling through an ordinary red-brick city intersection near the classic brick clocktower with worn crosswalk paint and pedestrians, while a giant glowing blue storm wall shimmers far down the street and a weathered blue hot-air battle bus floats high in the bright sky.',
    videoUrl: DEMO_VIDEOS.characterAfter,
    fallbackVideoUrl: DEMO_VIDEOS.characterAfter,
    previewImage: GENERATED_MEDIA.fortniteTilted,
    durationSec: 5,
  },

  // --- ROW 2: STREETS, NEON, WEATHER & HARLEY CRUISERS (12 presets) ---
  {
    id: 'harley-route66',
    category: 'Harley & Cruiser Rides',
    toolCategory: 'CAR & HARLEY CHASE',
    vehicleFocus: 'motorcycle',
    title: 'Harley Route 66: Monument Valley Sunset',
    name: 'Harley Route 66: Monument Valley Sunset',
    shortName: 'Route 66',
    badge: 'BIKER FAVORITE',
    tagline: 'Raw rolling sunset cruise down US-163 with towering red desert buttes.',
    scenePrompt:
      'Raw rolling handheld smartphone video captured from a low chase vehicle tracking the real moving Harley-Davidson cruiser motorcycle down the cracked two-lane asphalt of Route 66 toward Monument Valley sandstone buttes at hazy desert sunset; chrome exhaust pipes, V-twin engine, spoked wheels spinning cleanly, leather saddlebags, and rider jacket locked identically with dusty desert shoulder scrub and natural golden-amber lens haze.',
    videoUrl: DEMO_VIDEOS.sunsetAfter,
    fallbackVideoUrl: DEMO_VIDEOS.sunsetAfter,
    previewImage: GENERATED_MEDIA.madmaxCitadel,
    durationSec: 6,
  },
  {
    id: 'soa-coastal-fog',
    category: 'Harley & Cruiser Rides',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'motorcycle',
    title: 'Sons of Anarchy: Coastal Highway Fog',
    name: 'Sons of Anarchy: Coastal Highway Fog',
    shortName: 'Coastal Fog',
    badge: 'NEW',
    tagline: 'Overcast Pacific cliffside highway wrapped in thick rolling sea mist.',
    scenePrompt:
      'Authentic unedited handheld chase footage of the real moving cruiser motorcycle leaning along a winding damp Pacific Coast Highway cliffside road shrouded in dense rolling overcast sea fog; cool damp asphalt, guardrails, coastal pines, and exact chrome/black motorcycle fairing, wheels, and rider posture strictly preserved.',
    videoUrl: DEMO_VIDEOS.snowAfter,
    fallbackVideoUrl: DEMO_VIDEOS.snowAfter,
    previewImage: GENERATED_MEDIA.arcticIce,
    durationSec: 6,
  },
  {
    id: 'ghost-rider-freeway',
    category: 'Harley & Cruiser Rides',
    toolCategory: 'CAR & HARLEY CHASE',
    vehicleFocus: 'motorcycle',
    title: 'Ghost Rider: Midnight Hellfire Freeway',
    name: 'Ghost Rider: Midnight Hellfire Freeway',
    shortName: 'Hellfire Freeway',
    badge: 'VIRAL',
    tagline: 'Raw midnight freeway chase with amber ember sparks & heat haze behind tires.',
    scenePrompt:
      'Raw midnight handheld tracking video behind the exact moving cruiser motorcycle tearing down a dark empty desert concrete freeway with glowing orange-red hellfire embers and low asphalt sparks trailing naturally off the rear tire patch and reflecting physically off the real chrome exhaust and fenders—no cartoon flames, pure gritty night-camera exposure.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'contrast-[1.24] saturate-[1.5] hue-rotate-[-24deg]',
    previewImage: GENERATED_MEDIA.ffVault,
    durationSec: 6,
  },
  {
    id: 'gta-vinewood',
    category: 'Street Racing & Neon',
    toolCategory: 'UNIVERSE SWAP',
    vehicleFocus: 'both',
    title: 'GTA V: Vinewood Sign Overlook',
    name: 'GTA V: Vinewood Sign Overlook',
    shortName: 'Vinewood Sign',
    badge: 'POPULAR',
    tagline: 'Late-afternoon dirt turnout clip under the weathered VINEWOOD sign.',
    scenePrompt:
      'Raw late-afternoon car-meet handheld smartphone footage taken beside the dusty real vehicle rolling along a dry California dirt-and-gravel turnout with scrubby weeds and a rusty guardrail; the giant weathered white metal hillside letters clearly spelling "VINEWOOD" sit naturally on the dry brush hill in flat hazy afternoon sun.',
    videoUrl: DEMO_VIDEOS.truckNightGarage,
    fallbackVideoUrl: DEMO_VIDEOS.truckNightGarage,
    previewImage: GENERATED_MEDIA.gtavVinewood,
    durationSec: 6,
  },
  {
    id: 'initial-d-akina',
    category: 'Street Racing & Neon',
    toolCategory: 'CAR & HARLEY CHASE',
    vehicleFocus: 'both',
    title: 'Initial D: Mount Akina Five Hairpins',
    name: 'Initial D: Mount Akina Five Hairpins',
    shortName: 'Mount Akina',
    tagline: 'Gritty midnight clip beside scuffed guardrail & sodium-vapor fog.',
    scenePrompt:
      'Gritty midnight handheld smartphone footage tracking the real vehicle passing a scuffed, rusted white concrete mountain guardrail and weathered Japanese hairpin warning sign, with thick mountain fog illuminated by harsh yellowish-orange sodium-vapor streetlights.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'sepia-[0.35] contrast-[1.15] brightness-[0.9]',
    previewImage: GENERATED_MEDIA.initialDAkina,
    durationSec: 6,
  },
  {
    id: 'cyberpunk-nightcity',
    category: 'Street Racing & Neon',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'both',
    title: 'Cyberpunk: Arasaka Tower & Hologram Koi',
    name: 'Cyberpunk: Arasaka Tower & Hologram Koi',
    shortName: 'Arasaka Koi',
    badge: 'HOT',
    tagline: 'Rainy-night overpass clip with wet reflections & glowing sky koi.',
    scenePrompt:
      'Raw rainy-night handheld smartphone footage taken on a wet Tokyo-style elevated highway overpass tracking the real vehicle, reflecting messy street signs and rain droplets while a massive translucent 3D holographic neon koi fish floats between distant skyscrapers in the drizzle.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'hue-rotate-[165deg] saturate-[1.4] contrast-[1.15]',
    previewImage: GENERATED_MEDIA.cyberpunkKoi,
    durationSec: 6,
  },
  {
    id: 'nfs-heat-miami',
    category: 'Street Racing & Neon',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'both',
    title: 'NFS Heat: Palm City Neon Bridge',
    name: 'NFS Heat: Palm City Neon Bridge',
    shortName: 'Palm Bridge',
    tagline: 'Handheld rainy bridge clip with oil-stained puddles & neon palms behind.',
    scenePrompt:
      'Handheld night smartphone footage tracking the wet real vehicle crossing a coastal concrete suspension bridge in humid rain, with bright pink and cyan neon-lit palm trees reflecting unevenly on oil-stained rain puddles and cracked expansion joints.',
    videoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackVideoUrl: DEMO_VIDEOS.beforeHarley,
    fallbackFilterClass: 'hue-rotate-[285deg] saturate-[1.35] contrast-[1.12]',
    previewImage: GENERATED_MEDIA.nfsPalmBridge,
    durationSec: 6,
  },
  {
    id: 'fast-furious-vault',
    category: 'Street Racing & Neon',
    toolCategory: 'DEALERSHIP COMMERCIAL',
    vehicleFocus: 'both',
    title: "Fast & Furious: Rio Vault Heist & Dom's Garage",
    name: "Fast & Furious: Rio Vault Heist & Dom's Garage",
    shortName: 'Rio Vault',
    tagline: 'Unfiltered fluorescent garage clip beside open rusted steel bank vault.',
    scenePrompt:
      'Unfiltered indoor handheld smartphone footage of the real vehicle rolling inside a raw, gritty concrete underground garage illuminated only by harsh cool-white fluorescent ceiling tubes over oil-stained floors, with massive heavy rusted circular steel bank vault doors swung open behind.',
    videoUrl: DEMO_VIDEOS.policeChase,
    fallbackVideoUrl: DEMO_VIDEOS.policeChase,
    previewImage: GENERATED_MEDIA.ffVault,
    durationSec: 6,
  },
  {
    id: 'arctic-ice-crack',
    category: 'Epic & Commercial',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'both',
    title: 'Arctic Frozen Lake: Cracked Blue Ice',
    name: 'Arctic Frozen Lake: Cracked Blue Ice',
    shortName: 'Arctic Ice',
    badge: 'RIDE FX STYLE',
    tagline: 'Cold overcast hip-height clip on thick scratched ice with spiderweb cracks.',
    scenePrompt:
      'Cold overcast-day handheld smartphone footage taken at hip height beside the salt-sprayed real vehicle gliding across thick, scratched natural frozen lake ice with deep white spiderweb stress cracks directly underneath the tires and snowy mountains receding into flat gray winter cloud haze.',
    videoUrl: DEMO_VIDEOS.snowAfter,
    fallbackVideoUrl: DEMO_VIDEOS.snowAfter,
    previewImage: GENERATED_MEDIA.arcticIce,
    durationSec: 6,
  },
  {
    id: 'monaco-f1-marina',
    category: 'Epic & Commercial',
    toolCategory: 'DEALERSHIP COMMERCIAL',
    vehicleFocus: 'car',
    title: 'Monaco F1: Fairmont Hairpin & Superyachts',
    name: 'Monaco F1: Fairmont Hairpin & Superyachts',
    shortName: 'Monaco F1',
    badge: 'BEST FOR SELLING',
    tagline: 'Raw midday tourist clip against scuffed GP curbs & harbor yachts.',
    scenePrompt:
      'Raw midday tourist handheld smartphone footage of the real vehicle rolling past scuffed, tire-marked red-and-white street circuit curbs along Monaco harbor with metal Armco barriers, pedestrians in summer clothes, and white yachts docked under harsh unedited Mediterranean sunlight.',
    videoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackFilterClass: 'contrast-[1.12] saturate-[1.22] brightness-[1.03]',
    previewImage: GENERATED_MEDIA.monacoF1,
    durationSec: 6,
  },
  {
    id: 'interstellar-gargantua',
    category: 'Epic & Commercial',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'both',
    title: 'Interstellar: Gargantua Black Hole Ocean',
    name: 'Interstellar: Gargantua Black Hole Ocean',
    shortName: 'Gargantua',
    badge: 'IMAX STYLE',
    tagline: 'Bleak overcast beach clip with tires in foam under blinding sky ring.',
    scenePrompt:
      'Bleak, overcast shoreline handheld smartphone footage of the real vehicle rolling through ankle-deep rippling gray ocean water and cloudy surf foam, while a colossal blindingly bright golden-ringed Gargantua black hole looms high in the hazy pale-gray sky with subtle vertical lens flare.',
    videoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackFilterClass: 'saturate-[0.42] contrast-[1.16] brightness-[0.94]',
    previewImage: GENERATED_MEDIA.interstellarBh,
    durationSec: 6,
  },
  {
    id: 'madmax-sandstorm',
    category: 'Epic & Commercial',
    toolCategory: 'WEATHER & LIGHT',
    vehicleFocus: 'both',
    title: 'Mad Max: Citadel & Desert Sandstorm',
    name: 'Mad Max: Citadel & Desert Sandstorm',
    shortName: 'Citadel Storm',
    tagline: 'Dusty roadside highway clip facing an opaque brown-orange dust wall.',
    scenePrompt:
      'Dusty roadside handheld smartphone footage of the dirt-coated real vehicle driving down a cracked, sun-faded desert asphalt highway with scrubby dry brush and loose gravel, facing a massive terrifying opaque wall of brown-orange desert dust storm rolling behind jagged desert rock buttes under harsh hazy sunlight.',
    videoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackVideoUrl: DEMO_VIDEOS.beforeCabriolet,
    fallbackFilterClass: 'sepia-[0.46] saturate-[1.3] contrast-[1.15]',
    previewImage: GENERATED_MEDIA.madmaxCitadel,
    durationSec: 6,
  },
];

// Export alias matching earlier modules
export const MOTION_PRESETS = CAR_PRESETS;

// Convenience row groupings matching the RideFX carousel layout
export const UNIVERSE_CAROUSEL_PRESETS = CAR_PRESETS.filter(
  (p) => p.category === 'Anime & Gaming Live-Action'
);

export const STREET_WEATHER_HARLEY_PRESETS = CAR_PRESETS.filter(
  (p) => p.category !== 'Anime & Gaming Live-Action'
);

// Build final combined prompt + negative prompt sent to WaveSpeedAI Kling V2V / Wan V2V
export function buildFinalPrompt(
  presetId: string,
  aspectRatio?: AspectRatioOption,
  vehicleType?: VehicleType
): { prompt: string; negative_prompt: string } {
  const selected = CAR_PRESETS.find((p) => p.id === presetId) || CAR_PRESETS[0];
  const vehicleNote =
    vehicleType === 'motorcycle'
      ? ' Focus strictly on keeping the moving motorcycle / Harley-Davidson cruiser frame, chrome exhaust pipes, V-twin engine, spoked/mag wheels, saddlebags, and rider helmet/jacket locked identically.'
      : vehicleType === 'car'
      ? ' Focus strictly on keeping the moving car / cabriolet body lines, convertible top, clearcoat reflections, rims, and cabin occupants locked identically.'
      : '';
  const framingNote = aspectRatio
    ? aspectRatio === '9:16'
      ? ' Vertical 9:16 mobile reel framing centered cleanly on the real vehicle.'
      : ' Wide 16:9 commercial framing with realistic horizon breathing room.'
    : '';

  return {
    prompt: `${MASTER_REALISM_PREFIX}${selected.scenePrompt}${vehicleNote}${MASTER_REALISM_SUFFIX}${framingNote}`,
    negative_prompt: STRICT_NEGATIVE_PROMPT,
  };
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'enthusiast',
    name: 'Rider',
    audience: 'For riders testing the waters.',
    priceUsd: 12,
    creditsPerMonth: 120,
    popular: true,
    features: [
      'Background Swap, Bike Swap and Character Swap in HD or Full HD',
      'Lighting & Weather and Car Chase in HD',
      'Image Generator',
      'No watermark',
      'Top up with credit packs anytime',
    ],
    ctaLabel: 'Get Started',
  },
  {
    id: 'basic',
    name: 'Basic',
    audience: 'For riders posting every week.',
    priceUsd: 34,
    creditsPerMonth: 270,
    popular: false,
    features: [
      'Background Swap, Bike Swap and Character Swap in HD or Full HD',
      'Lighting & Weather and Car Chase in HD',
      'Image Generator',
      'No watermark',
      'Top up with credit packs anytime',
    ],
    ctaLabel: 'Get Started',
  },
  {
    id: 'pro',
    name: 'Creator',
    audience: 'For creators and business owners.',
    priceUsd: 69,
    creditsPerMonth: 600,
    popular: false,
    features: [
      'Background Swap, Bike Swap and Character Swap in HD or Full HD',
      'Lighting & Weather and Car Chase in HD',
      'Image Generator',
      'No watermark',
      'Top up with credit packs anytime',
      'Early access to new tools',
    ],
    ctaLabel: 'Get Started',
  },
];

export const CREDIT_BREAKDOWN_ROWS = [
  {
    action: 'Universe Swap Clip (4–6s · 4K)',
    vehicle: 'Car, Cabriolet or Harley',
    credits: '1 Credit',
    output: '9:16 or 16:9 MP4',
  },
  {
    action: 'Harley & Car Rolling Chase (6s · 4K)',
    vehicle: 'Motorcycle / Car',
    credits: '1 Credit',
    output: 'Geometry-locked MP4',
  },
  {
    action: 'Weather & Light Swap (4–10s)',
    vehicle: 'Any moving vehicle',
    credits: '1 Credit',
    output: 'Natural overcast/night MP4',
  },
  {
    action: 'Dealership Listing Commercial',
    vehicle: 'Car / Bike inventory',
    credits: '1 Credit',
    output: 'Clean export on Pro ($69)',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Does NextWallStreet work for both cars and moving Harley-Davidson motorcycles?',
    a: 'Yes. Our Video-to-Video geometry lock tracks both cars (including open-top cabriolets) and moving motorcycles or Harley-Davidson cruisers—preserving chrome exhaust pipes, V-twin engines, spoked/mag wheels, saddlebags, and rider posture frame-by-frame.',
  },
  {
    q: 'What clip format and length should I upload?',
    a: 'Upload any raw handheld MP4, MOV, or WebM clip between 4 and 10 seconds long (max 50MB). Natural phone footage with clear lighting around your vehicle produces the most believable "Wait, is this real?" swap.',
  },
  {
    q: 'Is there a free trial?',
    a: 'No. Previewing demos, browsing all 18 scenes, and scrubbing before/after showcases is completely free. Rendering your own custom 4K video requires an active credit plan starting at $19/mo (5 credits) or $69/mo (25 credits).',
  },
  {
    q: 'What is the difference between Enthusiast ($19) and Pro ($69)?',
    a: 'Enthusiast includes 5 monthly credits with a subtle "Powered by NextWallStreet.com" badge on exports. Pro includes 25 monthly credits, priority GPU queue routing, full commercial dealership listing rights, and completely watermark-free MP4 exports.',
  },
  {
    q: 'How do my paid credits stay saved if I refresh or switch devices?',
    a: 'Your credits are permanently bound to your persistent session ID and email address. Link your email inside the checkout or login modal anytime to recover your balance and order history across devices.',
  },
];
