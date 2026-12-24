import { useId } from 'react';

interface GoldMedalIconProps {
  className?: string;
}

/**
 * Crisp 3D metallic gold #1 medal SVG designed to pair with luxury chrome typography
 * at compact header/footer sizes without relying on platform emojis.
 */
export function GoldMedalIcon({ className = 'h-4 w-3.5 shrink-0' }: GoldMedalIconProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const rimId = `gm-rim-${id}`;
  const faceId = `gm-face-${id}`;
  const innerId = `gm-inner-${id}`;
  const sheenId = `gm-sheen-${id}`;
  const ribLeftId = `gm-ribl-${id}`;
  const ribRightId = `gm-ribr-${id}`;
  const numId = `gm-num-${id}`;
  const glowId = `gm-glow-${id}`;

  return (
    <svg
      viewBox="0 0 28 34"
      fill="none"
      aria-hidden="true"
      className={`inline-block align-middle ${className}`}
    >
      <defs>
        <linearGradient id={ribLeftId} x1="4" y1="0" x2="14" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e2026" />
          <stop offset="55%" stopColor="#353944" />
          <stop offset="100%" stopColor="#111216" />
        </linearGradient>
        <linearGradient id={ribRightId} x1="24" y1="0" x2="14" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2a2d36" />
          <stop offset="45%" stopColor="#13151a" />
          <stop offset="100%" stopColor="#090a0d" />
        </linearGradient>

        <linearGradient id={rimId} x1="4" y1="10" x2="24" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="18%" stopColor="#f4cc5e" />
          <stop offset="40%" stopColor="#9c6b12" />
          <stop offset="56%" stopColor="#ffe89b" />
          <stop offset="78%" stopColor="#b88118" />
          <stop offset="100%" stopColor="#694607" />
        </linearGradient>

        <radialGradient id={faceId} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#fff2b5" />
          <stop offset="32%" stopColor="#e8b841" />
          <stop offset="72%" stopColor="#ad7812" />
          <stop offset="100%" stopColor="#5d3d05" />
        </radialGradient>

        <linearGradient id={innerId} x1="8" y1="13" x2="20" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6b4606" />
          <stop offset="50%" stopColor="#f8da7c" />
          <stop offset="100%" stopColor="#4f3303" />
        </linearGradient>

        <linearGradient id={sheenId} x1="7" y1="11" x2="21" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="38%" stopColor="#fff3bd" stopOpacity="0.18" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={numId} x1="14" y1="15" x2="14" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffdf2" />
          <stop offset="48%" stopColor="#fce494" />
          <stop offset="100%" stopColor="#a66f0c" />
        </linearGradient>

        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1" stdDeviation="1.1" floodColor="#f5c84c" floodOpacity="0.45" />
        </filter>
      </defs>

      {/* Luxury dark charcoal-and-gold V ribbon */}
      <path d="M5 1H11.6L14.6 10.6H9.8L5 1Z" fill={`url(#${ribLeftId})`} />
      <path d="M6.3 1H7.7L11.4 10.6H10.2L6.3 1Z" fill="#d9b24c" opacity="0.85" />
      <path d="M23 1H16.4L13.4 10.6H18.2L23 1Z" fill={`url(#${ribRightId})`} />
      <path d="M21.7 1H20.3L16.6 10.6H17.8L21.7 1Z" fill="#b88b28" opacity="0.75" />

      {/* Top metallic bale connector */}
      <rect x="10.2" y="9.2" width="7.6" height="3.2" rx="1.2" fill={`url(#${rimId})`} stroke="#4f3303" strokeWidth="0.6" />

      {/* 3D sculpted gold medallion */}
      <g filter={`url(#${glowId})`}>
        {/* Outer bevel body */}
        <circle cx="14" cy="21.2" r="10.6" fill={`url(#${rimId})`} stroke="#4d3204" strokeWidth="0.7" />
        {/* Recessed dark gold groove */}
        <circle cx="14" cy="21.2" r="8.6" fill={`url(#${innerId})`} />
        {/* Raised brushed gold face */}
        <circle cx="14" cy="21.2" r="7.7" fill={`url(#${faceId})`} />
        {/* Specular top-left arc highlight */}
        <ellipse cx="11.6" cy="17.8" rx="4.4" ry="2.2" transform="rotate(-24 11.6 17.8)" fill={`url(#${sheenId})`} />
        {/* Subtle embossed shadow behind #1 */}
        <text
          x="14"
          y="25.2"
          textAnchor="middle"
          fontSize="11.5"
          fontWeight="800"
          fontFamily="'Montserrat', system-ui, sans-serif"
          fill="#472d03"
          opacity="0.7"
        >
          1
        </text>
        {/* Crisp raised gold #1 */}
        <text
          x="14"
          y="24.7"
          textAnchor="middle"
          fontSize="11.5"
          fontWeight="800"
          fontFamily="'Montserrat', system-ui, sans-serif"
          fill={`url(#${numId})`}
          stroke="#593a05"
          strokeWidth="0.35"
          paintOrder="stroke fill"
        >
          1
        </text>
      </g>
    </svg>
  );
}
