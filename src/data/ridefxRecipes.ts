import type { AspectRatioOption, ToolCategoryId, VehicleType } from '../types';

export type OverlookLookId = 'sunset' | 'snow' | 'storm' | 'night';

export const OVERLOOK_LOOK_IDS: readonly OverlookLookId[] = [
  'sunset',
  'snow',
  'storm',
  'night',
] as const;

export interface OverlookLookMeta {
  id: OverlookLookId;
  label: string;
  image: string;
  swatchClass: string;
  promptClause: string;
  negativeClause: string;
}

export const OVERLOOK_LOOK_PROMPTS: Record<OverlookLookId, OverlookLookMeta> = {
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    image: '/assets/aistudio/sunset_sun__1__80df47c6.jpg',
    swatchClass: 'from-[#f4a261] via-[#c85a17] to-[#2e1508]',
    promptClause:
      'Golden-hour sunset lighting over the same hillside overlook. Low amber sun resting on the distant horizon behind layered orange and slate-blue clouds, warm rim light wrapping along the bike frame, fork tubes, tires, and galvanized guardrail, realistic long soft shadows falling across the dry hillside grass and gravel shoulder, authentic handheld smartphone exposure.',
    negativeClause: 'oversaturated HDR halo, neon sky, midday flat sun, blown-out highlights',
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    image: '/assets/aistudio/snow__1__76b44363.jpg',
    swatchClass: 'from-[#e2f1ff] via-[#7ba6cc] to-[#23384d]',
    promptClause:
      'Active snowfall winter weather at the exact same hillside overlook. Fine drifting snow flurries crossing the foreground and background, crisp cold overcast sky, light dusting of fresh snow resting across the asphalt shoulder, steel guardrail top, dirt slope, and distant trees. Cool bluish-white ambient light reflecting accurately off metallic forks and matte tires.',
    negativeClause: 'warm summer sunlight, fake flat white dots, cartoon snowflakes, plastic snow',
  },
  storm: {
    id: 'storm',
    label: 'Storm',
    image: '/assets/aistudio/lightning_storm_4fd645f2.jpg',
    swatchClass: 'from-[#94a3b8] via-[#475569] to-[#0f172a]',
    promptClause:
      'Dramatic approaching lightning storm over the exact same hillside overlook. Towering dark storm clouds filling the horizon with a crisp distant lightning bolt illuminating the cloud belly, wet darkened asphalt reflecting cool electric slate-blue sky tones, damp sheen along the metal guardrail, bike frame, and rubber tires, wind-tousled brush.',
    negativeClause: 'sunny blue sky, cartoon zig-zag lightning, purple sci-fi sky, dry dusty road',
  },
  night: {
    id: 'night',
    label: 'Night',
    image: '/assets/aistudio/night__2__ae4c0b1f.jpg',
    swatchClass: 'from-[#334155] via-[#1e293b] to-[#05070b]',
    promptClause:
      'Authentic clear night scene at the exact same hillside overlook. Deep navy-black twilight sky with subtle distant stars and warm city glow far along the horizon valley, realistic low-light smartphone sensor grain, cool moonlight grazing the guardrail and bike silhouette, subtle warm highlights from distant valley streetlights.',
    negativeClause: 'broad daylight, pitch-black crushed shadows, neon cyberpunk tint, fake fog',
  },
};

export interface RideFxRecipe {
  id: string;
  title: string;
  toolLabel: string;
  toolId: ToolCategoryId;
  defaultVehicle: VehicleType;
  previewVideoUrl: string;
  previewFallbackUrl: string;
  thumbnailImage: string;
  defaultStrength: number;
  supportsReferenceImage: boolean;
  referenceLabel?: string;
  referenceHint?: string;
  promptHint: string;
  subjectLockClause: string;
  basePrompt: string;
  negativePrompt: string;
}

const SHARED_REALISM_PREFIX =
  'Photorealistic raw live-action footage shot on handheld smartphone / ARRI Alexa Mini LF natural optical lens, real-world physics, exact temporal frame-to-frame stability, natural motion blur, zero CGI gloss. ';

const SHARED_NEGATIVE_PROMPT =
  'cartoon, anime, 3d render, CGI, plastic texture, warped wheels, bent spokes, flickering frame, extra limbs, duplicate bike, distorted license plate, watermark, logo overlay, text overlay, TikTok watermark, floating shadows, mismatched perspective';

export const RIDEFX_RECIPES: RideFxRecipe[] = [
  {
    id: 'sunset-beach-wheelie',
    title: 'Sunset beach wheelie',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/ride-after__1__5eb770c8.mp4',
    previewFallbackUrl: '/demos/fast/sunset-after.mp4',
    thumbnailImage: '/demos/posters/sunset-after.jpg',
    defaultStrength: 0.78,
    supportsReferenceImage: false,
    promptHint: 'Locks bike, wheelie angle, and rider; swaps road & sky to coastal sunset beach.',
    subjectLockClause:
      'Strictly preserve the exact foreground bike frame, spinning spoke wheels, lifted wheelie geometry, tires, rider body posture, clothing, and helmet motion frame-by-frame without any alteration.',
    basePrompt:
      'Replace only the background environment with a wide coastal beach highway at vivid sunset. Deep coral, amber, and violet clouds reflect off wet ocean surf and coastal palm silhouettes beyond the road shoulder. Warm golden-red sunset backlight wraps naturally around the rider shoulders, helmet visor, spinning tire edges, and chrome fork hardware, with damp asphalt reflecting the sunset horizon accurately.',
    negativePrompt:
      'inland forest background, flat midday gray sky, altered wheelie angle, morphed rider clothing',
  },
  {
    id: 'beach-cruiser-pursuit',
    title: 'Beach Cruiser pursuit',
    toolLabel: 'Car Chase',
    toolId: 'CAR CHASE',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/police-chase_90df3bf9.mp4',
    previewFallbackUrl: '/demos/fast/police-chase.mp4',
    thumbnailImage: '/demos/posters/police-chase.jpg',
    defaultStrength: 0.8,
    supportsReferenceImage: true,
    referenceLabel: 'Optional chase vehicle photo',
    referenceHint: 'Leave empty to use the default black-and-white police pursuit SUV.',
    promptHint: 'Adds a matching black-and-white police SUV matching your clip speed and road.',
    subjectLockClause:
      'Strictly preserve the foreground rider, helmet, clothing, bike chassis, lifted front wheel angle, speed, and original camera panning motion identically.',
    basePrompt:
      'Add a realistic black-and-white coastal police pursuit SUV (modern Ford Explorer / Tahoe silhouette with roof LED red-and-blue lightbar flashing) pacing smoothly right behind the rider in the adjacent lane along the wet overcast asphalt road. Match exact speed parallax, natural wheel rotation blur, wet road spray, and authentic red/blue emergency reflections across the damp pavement and bike rear fender.',
    negativePrompt:
      'floating police car, mismatched driving speed, cartoon siren glow, distorted police doors, altered rider',
  },
  {
    id: 'rider-turned-raider',
    title: 'Rider turned raider',
    toolLabel: 'Character Swap',
    toolId: 'CHARACTER SWAP',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/character-after__1__4e1d5f06.mp4',
    previewFallbackUrl: '/demos/fast/character-after.mp4',
    thumbnailImage: '/demos/posters/character-after.jpg',
    defaultStrength: 0.82,
    supportsReferenceImage: true,
    referenceLabel: 'Optional rider character photo',
    referenceHint: 'Leave empty for the default tactical masked raider outfit.',
    promptHint: 'Swaps only the rider into a rugged masked raider while keeping the bike and road identical.',
    subjectLockClause:
      'Strictly preserve the exact motorcycle frame, wheels, suspension travel, handlebars, road surface, background scenery, lighting direction, and riding posture frame-by-frame.',
    basePrompt:
      'Replace only the person riding the bike with a realistic armored tactical raider wearing weathered matte gear, dark goggles, utility straps, and gloved hands gripping the exact same handlebars. Match the original rider head tilt, torso lean, leg placement, wind ripple across fabric, and grounded contact shadows onto the bike seat and footpegs with zero flicker.',
    negativePrompt:
      'altered bike model, changed background road, floating rider hands, cartoonish armor, plastic mask',
  },
  {
    id: 'fall-overlook',
    title: 'Fall overlook',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    previewFallbackUrl: '/assets/aistudio/fall-after_63b492c8.mp4',
    thumbnailImage: '/assets/aistudio/image_6b1d891b.png',
    defaultStrength: 0.78,
    supportsReferenceImage: false,
    promptHint: 'Swaps the scenery to a crisp autumn hillside overlook with golden foliage.',
    subjectLockClause:
      'Strictly preserve the foreground bike geometry, metallic accents, wheel placement, guardrail position, and exact camera angle from the original clip.',
    basePrompt:
      'Replace the surrounding landscape and sky with an expansive autumn mountain overlook filled with warm amber, burnt orange, and deep crimson fall trees sweeping across rolling hills. Soft golden late-afternoon sunlight cuts through thin clouds, casting realistic warm highlights over the bike frame, tires, and asphalt shoulder with scattered fallen leaves along the gravel edge.',
    negativePrompt:
      'green summer leaves, winter snow, neon orange oversaturation, shifted guardrail geometry',
  },
  {
    id: 'truck-night-garage',
    title: 'Truck at a night garage',
    toolLabel: 'Background Swap',
    toolId: 'BACKGROUND SWAP',
    defaultVehicle: 'car',
    previewVideoUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    previewFallbackUrl: '/assets/aistudio/car-after_8c0d0ae0.mp4',
    thumbnailImage: '/assets/aistudio/image_3d3e9040.png',
    defaultStrength: 0.8,
    supportsReferenceImage: false,
    promptHint: 'Moves your truck or car into a moody illuminated concrete garage bay at night.',
    subjectLockClause:
      'Strictly preserve the exact foreground truck or car body shape, paint color, headlights, grille, wheels, tires, windows, and camera motion frame-by-frame.',
    basePrompt:
      'Place the vehicle outside and inside the apron of a sleek realistic modern automotive garage at night. Cool overhead LED bay tubes and subtle warm sodium edge lights bounce naturally across the vehicle clearcoat, windshield, wet polished concrete floor, and open steel roller doors. Moody deep-navy night sky overhead with crisp natural shadows directly beneath the undercarriage.',
    negativePrompt:
      'bright sunny parking lot, warped wheel arches, floating tires, fake neon laser strips, distorted windshield',
  },
  {
    id: 'white-bike-to-red-bike',
    title: 'White bike to red bike',
    toolLabel: 'Bike Swap',
    toolId: 'BIKE SWAP',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/bike-after__1__b4a5c582.mp4',
    previewFallbackUrl: '/demos/fast/bike-after.mp4',
    thumbnailImage: '/demos/posters/bike-after.jpg',
    defaultStrength: 0.84,
    supportsReferenceImage: true,
    referenceLabel: 'Optional target bike photo',
    referenceHint: 'Upload a photo of your target bike, or leave empty for the red anodized electric dirt bike.',
    promptHint: 'Swaps only the bike frame and plastics to a red build while locking camera & environment.',
    subjectLockClause:
      'Strictly preserve the exact background trees, sunset sky, horizon, ground surface, stand position, rider presence, and smooth camera parallax movement identically.',
    basePrompt:
      'Swap only the original white dirt bike / e-bike into a sleek bright candy-red anodized electric dirt bike with black spoked rims, matte black seat, dark fork uppers, and realistic red metallic frame reflections matching the exact same position, scale, wheelbase, lean angle, and ground shadow. Keep every weld, brake rotor, tire tread, and handlebar grip sharply detailed and temporally locked.',
    negativePrompt:
      'white residual plastics, changed trees or sunset sky, bent rims, warped handlebars, floating stand',
  },
  {
    id: 'one-overlook-four-looks',
    title: 'One overlook, four looks',
    toolLabel: 'Lighting & Weather',
    toolId: 'LIGHTING',
    defaultVehicle: 'motorcycle',
    previewVideoUrl: '/assets/aistudio/light-golden-sunset_56678954.mp4',
    previewFallbackUrl: '/demos/fast/lighting-sunset.mp4',
    thumbnailImage: '/assets/aistudio/sunset_sun__1__80df47c6.jpg',
    defaultStrength: 0.72,
    supportsReferenceImage: false,
    promptHint: 'Pick one look (Sunset, Snow, Storm, Night) and dial strength from subtle to dramatic.',
    subjectLockClause:
      'Strictly lock the exact bike frame, suspension, wheels, handlebars, guardrail, hillside silhouette, horizon line, and camera perspective unchanged — modify ONLY lighting, sky, atmosphere, and weather.',
    basePrompt:
      'Transform the lighting, sky atmosphere, and weather conditions around the locked foreground vehicle while maintaining true-to-life surface reflections, ambient occlusion, and natural dynamic range.',
    negativePrompt:
      'relocated vehicle, different background geography, morphed guardrail, artificial Instagram filter',
  },
];

export const TOOL_TO_RECIPE_ID: Partial<Record<ToolCategoryId, string>> = {
  'BACKGROUND SWAP': 'sunset-beach-wheelie',
  'CAR CHASE': 'beach-cruiser-pursuit',
  'BIKE SWAP': 'white-bike-to-red-bike',
  WEATHER: 'one-overlook-four-looks',
  LIGHTING: 'one-overlook-four-looks',
  'CHARACTER SWAP': 'rider-turned-raider',
};

export function getRideFxRecipe(id?: string | null): RideFxRecipe | undefined {
  if (!id) return undefined;
  return RIDEFX_RECIPES.find((r) => r.id === id);
}

export function sanitizeStrength(raw: unknown, fallback = 0.75): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.max(0.3, Math.min(1.0, num)) * 100) / 100;
}

export function sanitizePlaceLabel(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 60);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function sanitizeOverlookLookId(raw: unknown): OverlookLookId | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  return (OVERLOOK_LOOK_IDS as readonly string[]).includes(lower)
    ? (lower as OverlookLookId)
    : undefined;
}

export function buildRideFxPrompt(params: {
  recipeId: string;
  vehicleType?: VehicleType;
  aspectRatio?: AspectRatioOption;
  lookId?: OverlookLookId;
  strength?: number;
  placeLabel?: string;
}): {
  recipe: RideFxRecipe;
  prompt: string;
  negative_prompt: string;
  strength: number;
  lookId?: OverlookLookId;
  placeLabel?: string;
} {
  const recipe = getRideFxRecipe(params.recipeId) || RIDEFX_RECIPES[0];
  const vehicle: VehicleType = params.vehicleType || recipe.defaultVehicle;
  const ratio: AspectRatioOption = params.aspectRatio === '16:9' ? '16:9' : '9:16';
  const strength = sanitizeStrength(params.strength, recipe.defaultStrength);
  const placeLabel = sanitizePlaceLabel(params.placeLabel);
  const lookId =
    recipe.id === 'one-overlook-four-looks'
      ? sanitizeOverlookLookId(params.lookId) || 'sunset'
      : sanitizeOverlookLookId(params.lookId);

  const vehicleNote =
    vehicle === 'motorcycle'
      ? 'Keep the motorcycle/dirt bike geometry, spoke wheels, forks, brake discs, and rider contact points locked strictly.'
      : 'Keep the car or truck body panels, headlights, grille, tires, windows, and ground contact shadow locked strictly.';

  const framingNote =
    ratio === '9:16'
      ? 'Framing: vertical 9:16 mobile reel centered cleanly on the subject.'
      : 'Framing: widescreen 16:9 cinematic frame with balanced horizon space.';

  let sceneClause = recipe.basePrompt;
  let extraNegative = '';

  if (recipe.id === 'one-overlook-four-looks' && lookId) {
    const lookMeta = OVERLOOK_LOOK_PROMPTS[lookId];
    sceneClause = `${recipe.basePrompt} ${lookMeta.promptClause}`;
    extraNegative = `, ${lookMeta.negativeClause}`;
  } else if (placeLabel) {
    sceneClause = `${recipe.basePrompt} Environment target: ${placeLabel}, rendered with photorealistic matching light and ground perspective.`;
  }

  const intensityNote =
    strength >= 0.85
      ? 'Apply a bold, unmistakable full atmospheric transformation while keeping the locked subject intact.'
      : strength <= 0.45
      ? 'Apply a subtle, restrained natural adjustment blending seamlessly with the original camera grade.'
      : 'Balance the transformation strength naturally so lighting and edges look completely filmed in-camera.';

  const prompt = [
    SHARED_REALISM_PREFIX.trim(),
    recipe.subjectLockClause,
    vehicleNote,
    sceneClause,
    intensityNote,
    framingNote,
  ].join(' ');

  const negative_prompt = `${SHARED_NEGATIVE_PROMPT}, ${recipe.negativePrompt}${extraNegative}`;

  return {
    recipe,
    prompt,
    negative_prompt,
    strength,
    lookId,
    placeLabel,
  };
}
