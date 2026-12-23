import { useId } from 'react';

interface ChromeTextProps {
  text: string;
  className?: string;
  /** Shows the signature 4-point twinkling star glint on the top-left corner of the first letter */
  withGlint?: boolean;
  /** Horizontal stretch matching the extended automotive chrome display motif */
  stretchX?: number;
  /** Letter spacing in SVG units */
  letterSpacing?: number;
  /** Font size in SVG units */
  fontSize?: number;
  /** ViewBox dimensions tuned to the rendered phrase */
  viewBoxWidth?: number;
  viewBoxHeight?: number;
  /** Horizontal text alignment */
  align?: 'left' | 'center';
  /** Glint anchor position inside SVG viewBox */
  glintX?: number;
  glintY?: number;
  /** Radius scale for glint flare */
  glintScale?: number;
}

/**
 * Exact 3D dark-horizon liquid-chrome silver SVG typography:
 * - Extended Michroma capitals matching the reference motif
 * - Bright specular top reflection -> sharp black mirror horizon -> crisp white horizon flash -> liquid silver bottom
 * - Razor-sharp chrome rim stroke, subtle sweeping sheen, and twinkling 4-point star glint
 */
export function ChromeText({
  text,
  className = '',
  withGlint = true,
  stretchX = 1.2,
  letterSpacing = 3.5,
  fontSize = 54,
  viewBoxWidth = 560,
  viewBoxHeight = 76,
  align = 'left',
  glintX = 14,
  glintY = 14,
  glintScale = 1,
}: ChromeTextProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const fillId = `chrome-fill-${safeId}`;
  const strokeId = `chrome-stroke-${safeId}`;
  const sheenId = `chrome-sheen-${safeId}`;
  const flareId = `chrome-flare-${safeId}`;

  const anchorX = align === 'center' ? viewBoxWidth / 2 : 8;
  const textAnchor = align === 'center' ? 'middle' : 'start';
  const baselineY = Math.round(viewBoxHeight * 0.78);

  return (
    <span className={`inline-flex items-center align-middle ${className}`}>
      <span className="sr-only">{text}</span>
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        aria-hidden="true"
        role="presentation"
        className="block h-[1em] w-auto overflow-visible drop-shadow-[0_0_10px_rgba(220,235,255,0.22)] drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]"
      >
        <defs>
          {/* Classic liquid-chrome reflection with deep black mirror horizon & razor-bright mid flash */}
          <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="16%" stopColor="#e3eaf3" />
            <stop offset="36%" stopColor="#728094" />
            <stop offset="47%" stopColor="#141820" />
            <stop offset="52%" stopColor="#07090d" />
            <stop offset="56%" stopColor="#f8fbff" />
            <stop offset="72%" stopColor="#b8c3d2" />
            <stop offset="88%" stopColor="#3c4553" />
            <stop offset="100%" stopColor="#edf2f8" />
          </linearGradient>

          {/* Crisp beveled chrome rim stroke */}
          <linearGradient id={strokeId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="22%" stopColor="#e8eef6" />
            <stop offset="48%" stopColor="#4c5666" />
            <stop offset="54%" stopColor="#ffffff" />
            <stop offset="80%" stopColor="#8d99aa" />
            <stop offset="100%" stopColor="#f8fafc" />
          </linearGradient>

          {/* Sweeping metallic specular sheen */}
          <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="43%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="48%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="52%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="57%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="-1 0"
              to="1 0"
              dur="4.4s"
              repeatCount="indefinite"
            />
          </linearGradient>

          <radialGradient id={flareId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="26%" stopColor="#e4f0ff" stopOpacity="0.78" />
            <stop offset="62%" stopColor="#a8c8ff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g
          transform={`translate(${anchorX}, 0) scale(${stretchX}, 0.94) translate(${-anchorX}, 0)`}
          style={{ fontFamily: '"Michroma", var(--font-display)' }}
          fontSize={fontSize}
          fontWeight="400"
          textAnchor={textAnchor}
          letterSpacing={letterSpacing}
        >
          {/* Crisp dark outer edge separation */}
          <text
            x={anchorX}
            y={baselineY}
            fill="none"
            stroke="rgba(0,0,0,0.72)"
            strokeWidth="3.8"
            strokeLinejoin="round"
          >
            {text}
          </text>

          {/* Main 3D black-horizon liquid-chrome fill + bright beveled rim */}
          <text
            x={anchorX}
            y={baselineY}
            fill={`url(#${fillId})`}
            stroke={`url(#${strokeId})`}
            strokeWidth="2.1"
            strokeLinejoin="round"
            paintOrder="fill stroke"
          >
            {text}
          </text>

          {/* Sweeping white sheen highlight */}
          <text
            x={anchorX}
            y={baselineY}
            fill={`url(#${sheenId})`}
            stroke="none"
          >
            {text}
          </text>
        </g>

        {/* Signature twinkling 4-point chrome corner glint */}
        {withGlint && (
          <g transform={`translate(${glintX}, ${glintY}) scale(${glintScale})`}>
            <g className="chrome-glint">
              <circle cx="0" cy="0" r="20" fill={`url(#${flareId})`} />
              <path
                d="M0,-18 L1.8,-1.8 L18,0 L1.8,1.8 L0,18 L-1.8,1.8 L-18,0 L-1.8,-1.8 Z"
                fill="#ffffff"
              />
              <path
                d="M0,-10 L1,-1 L10,0 L1,1 L0,10 L-1,1 L-10,0 L-1,-1 Z"
                fill="#ffffff"
                transform="rotate(45)"
                opacity="0.82"
              />
            </g>
          </g>
        )}
      </svg>
    </span>
  );
}
