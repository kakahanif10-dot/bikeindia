import { useId } from 'react';

export interface PoolAvatarDef {
  id: string;
  name: string;
  ringStart: string;
  ringMid: string;
  ringEnd: string;
  bgInner: string;
  bgOuter: string;
}

export const POOL_AVATARS: readonly PoolAvatarDef[] = [
  {
    id: 'eight-ball-king',
    name: '8-Ball King',
    ringStart: '#fff2b2',
    ringMid: '#d9a426',
    ringEnd: '#5e3d05',
    bgInner: '#2e2412',
    bgOuter: '#070604',
  },
  {
    id: 'street-shark',
    name: 'Street Shark',
    ringStart: '#b8ecff',
    ringMid: '#2498d8',
    ringEnd: '#093459',
    bgInner: '#134978',
    bgOuter: '#051324',
  },
  {
    id: 'apex-tiger',
    name: 'Apex Tiger',
    ringStart: '#ffe3a8',
    ringMid: '#e8781a',
    ringEnd: '#5c2105',
    bgInner: '#6b290a',
    bgOuter: '#170702',
  },
  {
    id: 'volt-rider',
    name: 'Volt Rider',
    ringStart: '#f2ff9e',
    ringMid: '#a8e600',
    ringEnd: '#354f00',
    bgInner: '#273808',
    bgOuter: '#070a03',
  },
  {
    id: 'shadow-ninja',
    name: 'Shadow Ninja',
    ringStart: '#ffb3bd',
    ringMid: '#d1263d',
    ringEnd: '#4f0812',
    bgInner: '#470d16',
    bgOuter: '#0a0305',
  },
  {
    id: 'gold-lion',
    name: 'Gold Lion',
    ringStart: '#fff5c2',
    ringMid: '#e2aa2d',
    ringEnd: '#6e4504',
    bgInner: '#593707',
    bgOuter: '#120b02',
  },
  {
    id: 'chrome-skull',
    name: 'Chrome Skull',
    ringStart: '#ffffff',
    ringMid: '#9aa4b2',
    ringEnd: '#2e343e',
    bgInner: '#363c47',
    bgOuter: '#08090c',
  },
  {
    id: 'ice-wolf',
    name: 'Ice Wolf',
    ringStart: '#e0faff',
    ringMid: '#48c3e0',
    ringEnd: '#104961',
    bgInner: '#164c69',
    bgOuter: '#04141f',
  },
  {
    id: 'phantom-ace',
    name: 'Phantom Ace',
    ringStart: '#c2ffdc',
    ringMid: '#1ea861',
    ringEnd: '#074024',
    bgInner: '#0e4d2e',
    bgOuter: '#03140b',
  },
  {
    id: 'turbo-viper',
    name: 'Turbo Viper',
    ringStart: '#e0ff94',
    ringMid: '#59c922',
    ringEnd: '#184a06',
    bgInner: '#1d4d0a',
    bgOuter: '#061202',
  },
  {
    id: 'cyber-ronin',
    name: 'Cyber Ronin',
    ringStart: '#f5bfff',
    ringMid: '#a838db',
    ringEnd: '#3b0b59',
    bgInner: '#421163',
    bgOuter: '#0e0317',
  },
  {
    id: 'thunder-eagle',
    name: 'Thunder Eagle',
    ringStart: '#ffdca8',
    ringMid: '#c97e2a',
    ringEnd: '#4f2806',
    bgInner: '#52300e',
    bgOuter: '#140b03',
  },
  {
    id: 'midnight-bandit',
    name: 'Midnight Bandit',
    ringStart: '#d6e4ff',
    ringMid: '#5a6b8a',
    ringEnd: '#181e29',
    bgInner: '#212938',
    bgOuter: '#05070b',
  },
  {
    id: 'solar-phoenix',
    name: 'Solar Phoenix',
    ringStart: '#ffefb8',
    ringMid: '#f2571b',
    ringEnd: '#5e1103',
    bgInner: '#6e1e08',
    bgOuter: '#1a0502',
  },
  {
    id: 'diamond-boss',
    name: 'Diamond Boss',
    ringStart: '#f0faff',
    ringMid: '#7bc6e8',
    ringEnd: '#1a3f5c',
    bgInner: '#1e4263',
    bgOuter: '#060f1a',
  },
];

export const DEFAULT_AVATAR_ID = POOL_AVATARS[0].id;

export function getPoolAvatar(avatarId: string | undefined | null): PoolAvatarDef {
  return POOL_AVATARS.find((a) => a.id === avatarId) ?? POOL_AVATARS[0];
}

function AvatarArtwork({ id }: { id: string }) {
  switch (id) {
    case 'eight-ball-king':
      return (
        <g>
          {/* Classic glossy 8-ball */}
          <circle cx="32" cy="36" r="17" fill="#0d0d10" stroke="#2f323b" strokeWidth="1" />
          <ellipse cx="26" cy="27" rx="7" ry="4" transform="rotate(-24 26 27)" fill="#ffffff" opacity="0.32" />
          <circle cx="32" cy="36" r="7.8" fill="#f7f7f9" />
          <text x="32" y="40" textAnchor="middle" fontSize="11.5" fontWeight="900" fontFamily="system-ui,sans-serif" fill="#09090b">
            8
          </text>
          {/* Golden tilted king crown */}
          <path d="M19 20L21 9L28 15L32 7L36 15L43 9L45 20Z" fill="#f5c63d" stroke="#6b4506" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="21" cy="9" r="1.8" fill="#fff2b2" />
          <circle cx="32" cy="7" r="2.1" fill="#fff2b2" />
          <circle cx="43" cy="9" r="1.8" fill="#fff2b2" />
          <rect x="19" y="18.2" width="26" height="3.2" rx="1" fill="#d99c18" stroke="#6b4506" strokeWidth="0.9" />
        </g>
      );

    case 'street-shark':
      return (
        <g>
          {/* Stylized fierce shark head + cool shades */}
          <path d="M13 42C16 24 26 14 39 14C45 14 50 18 52 24L45 30L51 35C47 45 38 51 24 51C18 51 14 48 13 42Z" fill="#3b82b8" stroke="#0d2a42" strokeWidth="1.4" />
          <path d="M18 46C24 41 37 39 48 37C44 46 35 51 24 51C21 51 19 49 18 46Z" fill="#e6f4ff" />
          {/* Sharp grin teeth */}
          <path d="M27 42L30 38L33 42L36 38L39 41L42 37L45 39" fill="none" stroke="#0d2a42" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Gill lines */}
          <path d="M19 31L21 38M22 30L24 37" stroke="#0d2a42" strokeWidth="1.4" strokeLinecap="round" />
          {/* Dark aviator shades */}
          <path d="M24 24H46L44 31C42 32 38 32 36 29L35 28L34 29C32 32 27 32 25 30Z" fill="#0b0f17" stroke="#b8ecff" strokeWidth="1.2" />
          <path d="M27 25.5H32L29 29" stroke="#7dd3fc" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
        </g>
      );

    case 'apex-tiger':
      return (
        <g>
          {/* Ears */}
          <circle cx="19" cy="19" r="6" fill="#e87a1a" stroke="#451903" strokeWidth="1.3" />
          <circle cx="45" cy="19" r="6" fill="#e87a1a" stroke="#451903" strokeWidth="1.3" />
          {/* Tiger head */}
          <path d="M14 34C14 22 22 15 32 15C42 15 50 22 50 34C50 44 43 51 32 51C21 51 14 44 14 34Z" fill="#f28c28" stroke="#451903" strokeWidth="1.4" />
          {/* Cheek fur */}
          <path d="M16 38C20 44 26 47 32 47C38 47 44 44 48 38C45 48 39 51 32 51C25 51 19 48 16 38Z" fill="#fff4e0" />
          {/* Stripes */}
          <path d="M28 16L32 23L36 16M16 26L23 28M48 26L41 28M15 33L21 34M49 33L43 34" stroke="#1e0d05" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Fierce glowing amber eyes */}
          <path d="M21 30L28 32L23 34Z" fill="#fff200" stroke="#1e0d05" strokeWidth="1" />
          <path d="M43 30L36 32L41 34Z" fill="#fff200" stroke="#1e0d05" strokeWidth="1" />
          {/* Nose & brow */}
          <path d="M29 39H35L32 43Z" fill="#2b1208" />
        </g>
      );

    case 'volt-rider':
      return (
        <g>
          {/* Full-face racing motorcycle helmet */}
          <path d="M14 37C14 21 22 12 33 12C44 12 51 20 51 33C51 44 44 50 34 50H23C17 50 14 45 14 37Z" fill="#181b20" stroke="#C8FF00" strokeWidth="1.6" />
          {/* Lime speed stripes */}
          <path d="M22 14L38 14L33 21L18 21Z" fill="#C8FF00" />
          <path d="M15 41L28 41L31 46H17Z" fill="#C8FF00" opacity="0.9" />
          {/* Sleek mirrored visor */}
          <path d="M23 24H49C50 28 49 34 45 36H26C22 34 21 29 23 24Z" fill="#090c10" stroke="#d9ff66" strokeWidth="1.3" />
          <path d="M25 27L42 27L37 33H24Z" fill="#C8FF00" opacity="0.28" />
          <path d="M26 26.5H36" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </g>
      );

    case 'shadow-ninja':
      return (
        <g>
          {/* Crimson headband */}
          <rect x="13" y="20" width="38" height="7" rx="3" fill="#d1263d" stroke="#2a050b" strokeWidth="1.2" />
          <path d="M47 22L54 17L52 27Z" fill="#b31b30" />
          {/* Hood / mask */}
          <circle cx="32" cy="34" r="17" fill="#16161c" stroke="#2b2c36" strokeWidth="1.2" />
          <rect x="13" y="19" width="38" height="6" rx="2" fill="#e02c44" />
          {/* Skin eye slit */}
          <path d="M19 29H45V35C41 36 23 36 19 35Z" fill="#d8b49c" />
          {/* Glowing red/white eyes */}
          <path d="M21 31L28 32.5L23 34Z" fill="#ff3b5c" />
          <path d="M43 31L36 32.5L41 34Z" fill="#ff3b5c" />
          <circle cx="24.5" cy="32.5" r="1" fill="#ffffff" />
          <circle cx="39.5" cy="32.5" r="1" fill="#ffffff" />
          {/* Metallic emblem plate */}
          <rect x="26" y="19.8" width="12" height="4.4" rx="1" fill="#c9cfd8" stroke="#18181b" strokeWidth="0.9" />
        </g>
      );

    case 'gold-lion':
      return (
        <g>
          {/* Majestic lion mane */}
          <path d="M32 9L38 14L46 13L47 21L53 26L49 34L52 42L44 46L39 52L32 49L25 52L20 46L12 42L15 34L11 26L17 21L18 13L26 14Z" fill="#c98014" stroke="#4a2b04" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Inner face */}
          <path d="M20 31C20 22 25 18 32 18C39 18 44 22 44 31C44 40 39 45 32 45C25 45 20 40 20 31Z" fill="#f5c654" stroke="#6b4205" strokeWidth="1.2" />
          {/* Eyes */}
          <path d="M23 29L29 30.5L25 32.5Z" fill="#2e1802" />
          <path d="M41 29L35 30.5L39 32.5Z" fill="#2e1802" />
          {/* Nose */}
          <path d="M28 35H36L32 39.5Z" fill="#4f2903" />
          <path d="M32 39.5V43M27 42C29 44 35 44 37 42" stroke="#4f2903" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'chrome-skull':
      return (
        <g>
          {/* Polished chrome skull */}
          <path d="M17 31C17 19 23 13 32 13C41 13 47 19 47 31C47 37 43 41 40 43V49H24V43C21 41 17 37 17 31Z" fill="#dce2ea" stroke="#22262e" strokeWidth="1.4" />
          <path d="M23 16C26 14 33 14 37 16C31 19 25 19 23 16Z" fill="#ffffff" opacity="0.85" />
          {/* Cool mirrored sunglasses */}
          <rect x="20" y="25" width="11" height="8" rx="3" fill="#0d1117" stroke="#ffffff" strokeWidth="1" />
          <rect x="33" y="25" width="11" height="8" rx="3" fill="#0d1117" stroke="#ffffff" strokeWidth="1" />
          <path d="M31 28H33" stroke="#d1d5db" strokeWidth="1.5" />
          <path d="M22 27L28 27" stroke="#93c5fd" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M35 27L41 27" stroke="#93c5fd" strokeWidth="1.2" strokeLinecap="round" />
          {/* Nose cavity */}
          <path d="M32 34L29.5 39H34.5Z" fill="#1f242c" />
          {/* Teeth bars */}
          <path d="M27 43V49M32 43V49M37 43V49" stroke="#22262e" strokeWidth="1.6" />
        </g>
      );

    case 'ice-wolf':
      return (
        <g>
          {/* Pointed ears */}
          <path d="M17 28L18 11L28 21Z" fill="#cbd5e1" stroke="#0f2f45" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M47 28L46 11L36 21Z" fill="#cbd5e1" stroke="#0f2f45" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Wolf face */}
          <path d="M15 32L21 20H43L49 32L42 46L32 52L22 46Z" fill="#e2eff7" stroke="#0f2f45" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Slate forehead mask */}
          <path d="M21 20L32 25L43 20L47 32L36 33L32 38L28 33L17 32Z" fill="#466987" />
          {/* Glowing cyan eyes */}
          <path d="M22 30L29 32L24 34Z" fill="#38f3ff" />
          <path d="M42 30L35 32L40 34Z" fill="#38f3ff" />
          {/* Snout */}
          <path d="M28 41H36L32 46Z" fill="#0d1e2e" />
        </g>
      );

    case 'phantom-ace':
      return (
        <g>
          {/* Tilted ace card */}
          <rect x="16" y="13" width="32" height="40" rx="5" transform="rotate(-6 32 33)" fill="#f8fafc" stroke="#111827" strokeWidth="1.3" />
          <text x="20" y="25" fontSize="10" fontWeight="900" fontFamily="serif" fill="#0f172a">
            A
          </text>
          {/* Golden Spade */}
          <path d="M32 20C32 20 21 30 21 36C21 40 25 42 29 39C29 42 28 44 25 46H39C36 44 35 42 35 39C39 42 43 40 43 36C43 30 32 20 32 20Z" fill="#0f172a" stroke="#d9a426" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="32" cy="34" r="3" fill="#22c55e" />
        </g>
      );

    case 'turbo-viper':
      return (
        <g>
          {/* Cobra hood */}
          <path d="M32 10C43 10 51 20 49 32C47 41 40 49 32 52C24 49 17 41 15 32C13 20 21 10 32 10Z" fill="#1b5e20" stroke="#a3ff47" strokeWidth="1.5" />
          {/* Inner hood ribs */}
          <path d="M23 21C27 16 37 16 41 21L38 45L32 49L26 45Z" fill="#32a827" />
          {/* Fierce slanted yellow eyes */}
          <path d="M22 25L30 28L24 30Z" fill="#e6ff3b" stroke="#0d1f06" strokeWidth="0.9" />
          <path d="M42 25L34 28L40 30Z" fill="#e6ff3b" stroke="#0d1f06" strokeWidth="0.9" />
          {/* Dual fangs */}
          <path d="M28 36L26 43L30 38M36 36L38 43L34 38" fill="#ffffff" />
          {/* Forked tongue */}
          <path d="M32 39V47M32 47L29 51M32 47L35 51" stroke="#ff3358" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'cyber-ronin':
      return (
        <g>
          {/* Samurai horns */}
          <path d="M29 19L16 10L23 23Z" fill="#f5c642" stroke="#2c0b42" strokeWidth="1" />
          <path d="M35 19L48 10L41 23Z" fill="#f5c642" stroke="#2c0b42" strokeWidth="1" />
          {/* Kabuto helmet dome */}
          <path d="M14 34C14 21 22 16 32 16C42 16 50 21 50 34L47 46H17Z" fill="#1e162e" stroke="#e879f9" strokeWidth="1.4" />
          {/* Glowing neon visor strip */}
          <path d="M19 30H45L42 36H22Z" fill="#090312" stroke="#f0abfc" strokeWidth="1.2" />
          <path d="M22 33H42" stroke="#e879f9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 33H40" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" />
          {/* Cheek guard vents */}
          <path d="M22 41H42M24 44H40" stroke="#a855f7" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'thunder-eagle':
      return (
        <g>
          {/* Feathered crest */}
          <path d="M14 28C18 16 29 12 42 15L36 19L48 21L38 25L49 28L35 31L29 48L14 39Z" fill="#f8fafc" stroke="#2e1905" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Curved golden beak */}
          <path d="M34 27C44 26 51 30 52 38C47 36 42 35 36 37Z" fill="#f59e0b" stroke="#4a2604" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Fierce brow & eye */}
          <path d="M24 23L35 26" stroke="#1f1204" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="29" cy="27.5" r="2.2" fill="#fde047" stroke="#1f1204" strokeWidth="0.9" />
          <circle cx="29.4" cy="27.5" r="1" fill="#09090b" />
        </g>
      );

    case 'midnight-bandit':
      return (
        <g>
          {/* Fedora / street cap */}
          <path d="M14 24L22 14H42L50 24Z" fill="#181b22" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="11" y="23" width="42" height="4.5" rx="2" fill="#0b0d12" stroke="#cbd5e1" strokeWidth="1" />
          {/* Face */}
          <path d="M18 28H46V42C46 47 40 50 32 50C24 50 18 47 18 42Z" fill="#d4b39a" />
          {/* Bandana over lower face */}
          <path d="M17 36C25 38 39 38 47 36L45 48C38 51 26 51 19 48Z" fill="#111318" stroke="#C8FF00" strokeWidth="1.1" />
          <path d="M23 43L32 46L41 43" fill="none" stroke="#C8FF00" strokeWidth="1.2" strokeLinecap="round" />
          {/* Mirror sunglasses */}
          <rect x="19" y="28" width="12" height="7" rx="2" fill="#020617" stroke="#e2e8f0" strokeWidth="1" />
          <rect x="33" y="28" width="12" height="7" rx="2" fill="#020617" stroke="#e2e8f0" strokeWidth="1" />
        </g>
      );

    case 'solar-phoenix':
      return (
        <g>
          {/* Blazing wings */}
          <path d="M32 49C18 44 12 31 13 18C19 22 23 26 26 30C26 22 28 15 32 10C36 15 38 22 38 30C41 26 45 22 51 18C52 31 46 44 32 49Z" fill="#f97316" stroke="#450a03" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Inner molten flame */}
          <path d="M32 46C22 41 19 32 21 25C25 28 27 31 28 34C29 27 30 20 32 15C34 20 35 27 36 34C37 31 39 28 43 25C45 32 42 41 32 46Z" fill="#facc15" />
          <path d="M32 44C27 40 26 34 32 26C38 34 37 40 32 44Z" fill="#fffbeb" />
        </g>
      );

    case 'diamond-boss':
    default:
      return (
        <g>
          {/* Crisp faceted luxury diamond */}
          <path d="M20 18H44L52 29L32 51L12 29Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M20 18L26 29L32 51L38 29L44 18Z" fill="#7dd3fc" opacity="0.65" />
          <path d="M12 29H52" stroke="#f0f9ff" strokeWidth="1.3" />
          <path d="M26 29L32 18L38 29" fill="#e0f2fe" opacity="0.9" />
          <path d="M22 20L17 27" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
          {/* Corner star sparkle */}
          <path d="M46 11L47.3 14.7L51 16L47.3 17.3L46 21L44.7 17.3L41 16L44.7 14.7Z" fill="#ffffff" />
        </g>
      );
  }
}

interface PoolAvatarProps {
  avatarId?: string | null;
  className?: string;
}

/**
 * Glossy circular 8 Ball Pool-style profile badge with sculpted metallic bezel,
 * radial studio shading, distinct icon/character artwork, and curved glass dome highlight.
 */
export function PoolAvatar({ avatarId, className = 'h-9 w-9' }: PoolAvatarProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const def = getPoolAvatar(avatarId);

  const ringGradId = `pa-ring-${uid}`;
  const bgGradId = `pa-bg-${uid}`;
  const glossGradId = `pa-gloss-${uid}`;
  const clipId = `pa-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={def.name}
      className={`shrink-0 rounded-full select-none ${className}`}
    >
      <defs>
        <linearGradient id={ringGradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={def.ringStart} />
          <stop offset="48%" stopColor={def.ringMid} />
          <stop offset="100%" stopColor={def.ringEnd} />
        </linearGradient>
        <radialGradient id={bgGradId} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor={def.bgInner} />
          <stop offset="100%" stopColor={def.bgOuter} />
        </radialGradient>
        <linearGradient id={glossGradId} x1="32" y1="5" x2="32" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="65%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="26.5" />
        </clipPath>
      </defs>

      {/* Outer sculpted metallic bevel ring */}
      <circle cx="32" cy="32" r="31" fill={`url(#${ringGradId})`} />
      <circle cx="32" cy="32" r="27.8" fill="#050507" />

      {/* Inner clipped scene */}
      <g clipPath={`url(#${clipId})`}>
        <circle cx="32" cy="32" r="27" fill={`url(#${bgGradId})`} />
        <AvatarArtwork id={def.id} />
        {/* Signature 8 Ball Pool glossy dome specular highlight */}
        <ellipse cx="32" cy="14" rx="22" ry="12" fill={`url(#${glossGradId})`} />
      </g>

      {/* Thin crisp inner specular bezel hairline */}
      <circle cx="32" cy="32" r="26.7" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="0.9" />
    </svg>
  );
}
