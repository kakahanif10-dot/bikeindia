import type { PlanId } from '../src/types';

export type WhopProductKey =
  | 'rider'
  | 'basic'
  | 'creator'
  | 'pack-60'
  | 'pack-130'
  | 'pack-230';

export interface WhopProductDefinition {
  key: WhopProductKey;
  label: string;
  priceInr: number;
  pricePaise: number;
  currency: 'inr';
  credits: number;
  planId: PlanId;
  envVar:
    | 'NEXT_PUBLIC_WHOP_URL_RIDER'
    | 'NEXT_PUBLIC_WHOP_URL_BASIC'
    | 'NEXT_PUBLIC_WHOP_URL_CREATOR'
    | 'NEXT_PUBLIC_WHOP_URL_PACK_60'
    | 'NEXT_PUBLIC_WHOP_URL_PACK_130'
    | 'NEXT_PUBLIC_WHOP_URL_PACK_230';
}

export const WHOP_PAYMENT_REDIRECT_URL = 'https://www.nextwallstreet.com/?payment=success';

export const WHOP_PRODUCTS: Record<WhopProductKey, WhopProductDefinition> = {
  rider: {
    key: 'rider',
    label: 'Rider',
    priceInr: 999,
    pricePaise: 99900,
    currency: 'inr',
    credits: 100,
    planId: 'enthusiast',
    envVar: 'NEXT_PUBLIC_WHOP_URL_RIDER',
  },
  basic: {
    key: 'basic',
    label: 'Basic',
    priceInr: 2899,
    pricePaise: 289900,
    currency: 'inr',
    credits: 220,
    planId: 'basic',
    envVar: 'NEXT_PUBLIC_WHOP_URL_BASIC',
  },
  creator: {
    key: 'creator',
    label: 'Creator',
    priceInr: 5899,
    pricePaise: 589900,
    currency: 'inr',
    credits: 600,
    planId: 'pro',
    envVar: 'NEXT_PUBLIC_WHOP_URL_CREATOR',
  },
  'pack-60': {
    key: 'pack-60',
    label: '60 Credits Pack',
    priceInr: 849,
    pricePaise: 84900,
    currency: 'inr',
    credits: 60,
    planId: 'enthusiast',
    envVar: 'NEXT_PUBLIC_WHOP_URL_PACK_60',
  },
  'pack-130': {
    key: 'pack-130',
    label: '130 Credits Pack',
    priceInr: 1699,
    pricePaise: 169900,
    currency: 'inr',
    credits: 130,
    planId: 'basic',
    envVar: 'NEXT_PUBLIC_WHOP_URL_PACK_130',
  },
  'pack-230': {
    key: 'pack-230',
    label: '230 Credits Pack',
    priceInr: 2999,
    pricePaise: 299900,
    currency: 'inr',
    credits: 230,
    planId: 'pro',
    envVar: 'NEXT_PUBLIC_WHOP_URL_PACK_230',
  },
};

export const PLAN_ID_TO_WHOP_KEY: Record<PlanId, WhopProductKey> = {
  enthusiast: 'rider',
  basic: 'basic',
  pro: 'creator',
};

function readPublicEnv(name: WhopProductDefinition['envVar']): string {
  try {
    const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const fromVite = viteEnv?.[name];
    if (typeof fromVite === 'string' && fromVite.trim()) {
      return fromVite.trim();
    }
  } catch {
    // Ignore outside Vite runtime
  }
  return '';
}

export function getWhopProductRawEnv(productKey: WhopProductKey): string {
  const def = WHOP_PRODUCTS[productKey];
  if (!def) return '';
  return readPublicEnv(def.envVar);
}

/**
 * Extracts a Whop plan ID (`plan_xxxxx`) from either a raw plan ID
 * or a full Whop checkout URL (e.g. `https://whop.com/checkout/plan_xxxxx`).
 */
export function extractWhopPlanId(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^plan_[a-zA-Z0-9]+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/\/?(plan_[a-zA-Z0-9]+)(?:[/?#]|$)/);
  return match ? match[1] : null;
}

export function getWhopProductPlanId(productKey: WhopProductKey): string | null {
  return extractWhopPlanId(getWhopProductRawEnv(productKey));
}

export function getWhopProductBaseUrl(productKey: WhopProductKey): string | null {
  const def = WHOP_PRODUCTS[productKey];
  if (!def) return null;
  const raw = readPublicEnv(def.envVar);
  if (!raw) return null;
  if (/^plan_[a-zA-Z0-9]+$/.test(raw)) {
    return `https://whop.com/checkout/${encodeURIComponent(raw)}`;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds the Whop checkout URL with buyer email, Firebase userId metadata,
 * and redirect URL back to NextWallStreet on payment success.
 */
export function buildWhopCheckoutUrl(
  productKey: WhopProductKey,
  user: { uid: string; email?: string | null }
): string | null {
  const baseUrl = getWhopProductBaseUrl(productKey);
  if (!baseUrl) return null;

  const url = new URL(baseUrl);
  if (user.email && user.email.includes('@')) {
    url.searchParams.set('email', user.email.trim().toLowerCase());
  }
  url.searchParams.set('metadata[userId]', user.uid);
  url.searchParams.set('redirect_url', WHOP_PAYMENT_REDIRECT_URL);
  return url.toString();
}

/**
 * Builds an inline iframe checkout URL with embed mode enabled
 * for popup checkout fallback when no `plan_` embed container is rendered.
 */
export function buildWhopEmbedUrl(
  productKey: WhopProductKey,
  user: { uid: string; email?: string | null; userSessionId?: string | null }
): string | null {
  const base = buildWhopCheckoutUrl(productKey, user);
  if (!base) return null;
  const url = new URL(base);
  url.searchParams.set('embed', '1');
  if (user.userSessionId) {
    url.searchParams.set('metadata[userSessionId]', user.userSessionId);
  }
  return url.toString();
}

/**
 * Matches a Whop webhook payment amount (INR paise or whole Rupees) / plan identifier
 * to the exact NextWallStreet credit grant:
 *   ₹999   -> +100 (Rider)
 *   ₹2,899 -> +220 (Basic)
 *   ₹5,899 -> +600 (Creator)
 *   ₹849   -> +60  (Pack 60)
 *   ₹1,699 -> +130 (Pack 130)
 *   ₹2,999 -> +230 (Pack 230)
 */
export function matchWhopPaymentToCredits(params: {
  amountCents?: number;
  currency?: string;
  planId?: string;
  productName?: string;
  productUrl?: string;
}): WhopProductDefinition | null {
  const raw =
    typeof params.amountCents === 'number' && Number.isFinite(params.amountCents)
      ? Math.round(params.amountCents)
      : undefined;

  if (raw !== undefined && raw > 0) {
    const products = Object.values(WHOP_PRODUCTS);

    // 1. Exact INR paise match (e.g. 99900, 289900, 589900, 84900, 169900, 299900)
    const byPaise = products.find((p) => p.pricePaise === raw);
    if (byPaise) return byPaise;

    // 2. Exact whole Rupee match (e.g. 999, 2899, 5899, 849, 1699, 2999)
    const byRupee = products.find((p) => p.priceInr === raw);
    if (byRupee) return byRupee;

    // 3. Safe ±₹15 tolerance for minor rounding/fee variance (tiers are >= ₹100 apart)
    const nearPaise = products.find((p) => Math.abs(p.pricePaise - raw) <= 1500);
    if (nearPaise) return nearPaise;

    const nearRupee = products.find((p) => Math.abs(p.priceInr - raw) <= 15);
    if (nearRupee) return nearRupee;
  }

  // 4. Match by plan ID or product name/label hints
  const haystack = `${params.planId || ''} ${params.productName || ''} ${params.productUrl || ''}`
    .trim()
    .toLowerCase();

  if (haystack) {
    if (haystack.includes('creator') || haystack.includes('600')) return WHOP_PRODUCTS.creator;
    if (haystack.includes('basic') || haystack.includes('220')) return WHOP_PRODUCTS.basic;
    if (haystack.includes('rider') || haystack.includes('100')) return WHOP_PRODUCTS.rider;
    if (haystack.includes('230')) return WHOP_PRODUCTS['pack-230'];
    if (haystack.includes('130')) return WHOP_PRODUCTS['pack-130'];
    if (haystack.includes('60')) return WHOP_PRODUCTS['pack-60'];
  }

  return null;
}
