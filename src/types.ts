export type PresetCategory =
  | 'Anime & Gaming Live-Action'
  | 'Street Racing & Neon'
  | 'Epic & Commercial'
  | 'Harley & Cruiser Rides';

export type ToolCategoryId =
  | 'UNIVERSE SWAP'
  | 'CAR & HARLEY CHASE'
  | 'WEATHER & LIGHT'
  | 'DEALERSHIP COMMERCIAL'
  | 'BACKGROUND SWAP'
  | 'CAR CHASE'
  | 'BIKE SWAP'
  | 'WEATHER'
  | 'LIGHTING'
  | 'CHARACTER SWAP';

export type VehicleType = 'car' | 'motorcycle';

export type AspectRatioOption = '9:16' | '16:9';

export type OrderStatus =
  | 'processing'
  | 'rendering'
  | 'queued_manual'
  | 'completed'
  | 'failed';

export type PlanId = 'enthusiast' | 'basic' | 'pro';

export interface MotionPreset {
  id: string;
  category: PresetCategory;
  toolCategory: ToolCategoryId;
  vehicleFocus: 'car' | 'motorcycle' | 'both';
  title: string;
  name: string;
  shortName: string;
  badge?: string;
  tagline: string;
  scenePrompt: string;
  /** Primary looping demo clip path inside public/demos/fast/ */
  videoUrl: string;
  /** Guaranteed live video fallback */
  fallbackVideoUrl: string;
  /** Subtle mood filter applied strictly when showing fallback footage so cards remain distinct */
  fallbackFilterClass?: string;
  /** Legacy static thumbnail path kept for backward compatibility */
  previewImage: string;
  durationSec: number;
}

export interface ToolCardItem {
  id: ToolCategoryId;
  title: string;
  subtitle: string;
  badge?: string;
  defaultPresetId: string;
  defaultVehicle: VehicleType;
  videoUrl: string;
  fallbackVideoUrl: string;
  fallbackFilterClass?: string;
}

export interface ShowcaseItem {
  id: string;
  recipeId?: string;
  title: string;
  shortLabel: string;
  tool: ToolCategoryId;
  toolLabel?: string;
  vehicleLabel: string;
  vehicleType: VehicleType;
  presetId: string;
  lookId?: 'sunset' | 'snow' | 'storm' | 'night';
  placeLabel?: string;
  promptSummary: string;
  beforeVideoUrl: string;
  beforeFallbackUrl: string;
  afterVideoUrl: string;
  afterFallbackUrl: string;
  afterFallbackFilterClass?: string;
}

export interface HeroDemoPair {
  id: string;
  label: string;
  newUniverse: string;
  presetId: string;
  vehicleType: VehicleType;
  beforeVideoUrl: string;
  beforeFallbackUrl: string;
  afterVideoUrl: string;
  afterFallbackUrl: string;
  afterFallbackFilterClass?: string;
}

export interface PricingPlan {
  id: PlanId;
  name: string;
  audience: string;
  priceUsd: number;
  creditsPerMonth: number;
  popular?: boolean;
  features: string[];
  ctaLabel: string;
}

export interface VideoOrder {
  id: string;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  recipeId?: string;
  toolLabel?: string;
  lookId?: 'sunset' | 'snow' | 'storm' | 'night';
  strength?: number;
  referenceImageUrl?: string;
  placeLabel?: string;
  sourceDurationSec?: number;
  sourceResolution?: string;
  presetId: string;
  presetName: string;
  aspectRatio: AspectRatioOption;
  inputMediaType?: 'video' | 'image';
  vehicleType?: VehicleType;
  originalVideoUrl?: string;
  originalImageUrl: string;
  originalFileName: string;
  videoUrl: string | null;
  promptUsed: string;
  negativePromptUsed?: string;
  provider: 'higgsfield' | 'wavespeed' | 'queue_manual' | 'admin_override';
  keySlotUsed?: number | null;
  providerJobId?: string | null;
  stageIndex: number; // 0: geometry, 1: lighting, 2: rendering, 3: complete
  watermarkRequired?: boolean;
  estimatedWaitMinutes?: number;
  notes?: string;
  firebaseUserId?: string | null;
  creditCost?: number;
  creditTxId?: string | null;
}

export interface SessionInfo {
  sessionId: string;
  userSessionId: string;
  customerEmail: string | null;
  credits: number;
  activePlan: PlanId | null;
  whopConfigured: boolean;
  paywallEnabled?: boolean;
  higgsfieldConfigured?: boolean;
  whopPlans: {
    enthusiast: string;
    pro: string;
  };
}
