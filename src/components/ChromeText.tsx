import { useId } from 'react';

interface ChromeTextProps {
  text: string;
  className?: string;
  /** Shows the razor-sharp 4-point twinkling star glint on the top-left bevel corner */
  withGlint?: boolean;
  /** Horizontal stretch matching ultra-wide automotive extended chrome caps */
  stretchX?: number;
  /** Vertical scale tweak for sleek razor proportions */
  stretchY?: number;
  /** Letter spacing in SVG units */
  letterSpacing?: number;
  /** Word spacing in SVG units */
  wordSpacing?: number;
  /** Font size in SVG units */
  fontSize?: number;
  /** ViewBox dimensions tuned to the rendered phrase */
  viewBoxWidth?: number;
  viewBoxHeight?: number;
  /** Horizontal text alignment */
  align?: 'left' | 'center';
  /** Glint anchor position inside SVG viewBox (sits directly on the top-left letter bevel) */
  glintX?: number;
  glintY?: number;
  /** Scale factor for pinpoint star flare */
  glintScale?: number;
}

/**
 * Cinema-grade 3D beveled tubular liquid-chrome SVG typography:
 * 1. High-contrast obsidian-black & razor-white diagonal mirror reflection (zero muddy flat gray)
 * 2. Real SVG 3D specular bevel lighting (feGaussianBlur + dual feSpecularLighting) hugging every glyph curve
 * 3. Thin razor-sharp chrome rim + deep dark inner recessed channel for true automotive chrome depth
 * 4. Tight sweeping diagonal sheen & pinpoint 4-point needle star flare sitting directly on the letter edge
 */
export function ChromeText({
  text,
  className = '',
  withGlint = true,
  stretchX = 1.32,
  stretchY = 0.88,
  letterSpacing = 4.5,
  wordSpacing = 8,
  fontSize = 54,
  viewBoxWidth = 640,
  viewBoxHeight = 76,
  align = 'left',
  glintX = 18,
  glintY = 18,
  glintScale = 0.85,
}: ChromeTextProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const fillId = `cfill-${safeId}`;
  const rimId = `crim-${safeId}`;
  const sheenId = `csheen-${safeId}`;
  const flareId = `cflare-${safeId}`;
  const bevelFilterId = `cbevel-${safeId}`;
  const clipId = `cclip-${safeId}`;

  const anchorX = align === 'center' ? viewBoxWidth / 2 : 10;
  const textAnchor = align === 'center' ? 'middle' : 'start';
  const baselineY = Math.round(viewBoxHeight * 0.77);

  const transformStr = `translate(${anchorX}, ${baselineY}) scale(${stretchX}, ${stretchY}) translate(${-anchorX}, ${-baselineY})`;

  return (
    <span className={`inline-flex items-center align-middle ${className}`}>
      <span className="sr-only">{text}</span>
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        aria-hidden="true"
        role="presentation"
        className="block h-[1em] w-auto overflow-visible"
      >
        <defs>
          {/* High-contrast diagonal liquid-chrome reflection: deep black mirror bands + razor pure-white flashes */}
          <linearGradient id={fillId} x1="0%" y1="0%" x2="24%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="10%" stopColor="#e8f0fa" />
            <stop offset="22%" stopColor="#5b6676" />
            <stop offset="33%" stopColor="#080a0e" />
            <stop offset="44%" stopColor="#020305" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="54%" stopColor="#9aa7b8" />
            <stop offset="63%" stopColor="#090b10" />
            <stop offset="76%" stopColor="#141922" />
            <stop offset="86%" stopColor="#eef4fc" />
            <stop offset="94%" stopColor="#c9d3e0" />
            <stop offset="100%" stopColor="#697587" />
          </linearGradient>

          {/* Crisp bright chrome bevel rim */}
          <linearGradient id={rimId} x1="0%" y1="0%" x2="12%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="18%" stopColor="#f1f6fc" />
            <stop offset="40%" stopColor="#3e4756" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="68%" stopColor="#5a6575" />
            <stop offset="88%" stopColor="#f4f8ff" />
            <stop offset="100%" stopColor="#9aa8ba" />
          </linearGradient>

          {/* Narrow angled specular mirror gleam sweeping across letters */}
          <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="18%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="44%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="48.5%" stopColor="#dcebff" stopOpacity="0.38" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="51.5%" stopColor="#dcebff" stopOpacity="0.38" />
            <stop offset="56%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="-1.1 0"
              to="1.1 0"
              dur="4.8s"
              repeatCount="indefinite"
            />
          </linearGradient>

          {/* Tight cold-white core flare for pinpoint star glint */}
          <radialGradient id={flareId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="22%" stopColor="#f0f6ff" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#bfd8ff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>

          {/* Exact glyph clip so inner bevels stay razor-sharp without bloating letters */}
          <clipPath id={clipId}>
            <text
              x={anchorX}
              y={baselineY}
              transform={transformStr}
              style={{ fontFamily: '"Michroma", var(--font-display)' }}
              fontSize={fontSize}
              fontWeight="400"
              textAnchor={textAnchor}
              letterSpacing={letterSpacing}
              wordSpacing={wordSpacing}
            >
              {text}
            </text>
          </clipPath>

          {/* True 3D raytraced tubular bevel filter using dual specular lights */}
          <filter
            id={bevelFilterId}
            x="-12%"
            y="-22%"
            width="124%"
            height="144%"
            colorInterpolationFilters="sRGB"
          >
            {/* Build smooth rounded heightmap from glyph alpha */}
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="blurMap" />

            {/* Top-left primary studio softbox specular ridge */}
            <feSpecularLighting
              in="blurMap"
              surfaceScale="4.6"
              specularConstant="1.65"
              specularExponent="28"
              lightingColor="#ffffff"
              result="specTop"
            >
              <feDistantLight azimuth="235" elevation="52" />
            </feSpecularLighting>
            <feComposite in="specTop" in2="SourceAlpha" operator="in" result="specTopClipped" />

            {/* Lower-right crisp cool-silver kicker rim reflection */}
            <feSpecularLighting
              in="blurMap"
              surfaceScale="3.8"
              specularConstant="1.05"
              specularExponent="34"
              lightingColor="#cfe3ff"
              result="specBottom"
            >
              <feDistantLight azimuth="48" elevation="42" />
            </feSpecularLighting>
            <feComposite in="specBottom" in2="SourceAlpha" operator="in" result="specBottomClipped" />

            {/* Screen-blend both specular highlights directly over SourceGraphic */}
            <feBlend in="SourceGraphic" in2="specTopClipped" mode="screen" result="lit1" />
            <feBlend in="lit1" in2="specBottomClipped" mode="screen" result="lit2" />

            {/* Ultra-tight metallic ambient edge sheen chained from lit2 */}
            <feDropShadow
              in="lit2"
              dx="0"
              dy="0"
              stdDeviation="1.4"
              floodColor="#d8e8ff"
              floodOpacity="0.28"
              result="glow"
            />
            <feDropShadow
              in="glow"
              dx="0"
              dy="2.5"
              stdDeviation="2.2"
              floodColor="#000000"
              floodOpacity="0.92"
              result="final"
            />
          </filter>
        </defs>

        {/* Main 3D Beveled Tubular Liquid-Chrome Stack */}
        <g filter={`url(#${bevelFilterId})`}>
          {/* Base razor-crisp diagonal obsidian/silver reflection fill */}
          <text
            x={anchorX}
            y={baselineY}
            transform={transformStr}
            style={{ fontFamily: '"Michroma", var(--font-display)' }}
            fontSize={fontSize}
            fontWeight="400"
            textAnchor={textAnchor}
            letterSpacing={letterSpacing}
            wordSpacing={wordSpacing}
            fill={`url(#${fillId})`}
          >
            {text}
          </text>

          {/* Clipped interior dark mirror channel + bright crisp hairline bevel rim */}
          <g clipPath={`url(#${clipId})`}>
            {/* Subtle dark recessed core stroke gives unmistakable hollow metallic bevel */}
            <text
              x={anchorX}
              y={baselineY}
              transform={transformStr}
              style={{ fontFamily: '"Michroma", var(--font-display)' }}
              fontSize={fontSize}
              fontWeight="400"
              textAnchor={textAnchor}
              letterSpacing={letterSpacing}
              wordSpacing={wordSpacing}
              fill="none"
              stroke="rgba(3,5,8,0.85)"
              strokeWidth="4.2"
              strokeLinejoin="round"
            >
              {text}
            </text>

            {/* Razor-sharp inner bright edge highlight */}
            <text
              x={anchorX}
              y={baselineY}
              transform={transformStr}
              style={{ fontFamily: '"Michroma", var(--font-display)' }}
              fontSize={fontSize}
              fontWeight="400"
              textAnchor={textAnchor}
              letterSpacing={letterSpacing}
              wordSpacing={wordSpacing}
              fill="none"
              stroke={`url(#${rimId})`}
              strokeWidth="1.9"
              strokeLinejoin="round"
            >
              {text}
            </text>

            {/* Sweeping diagonal specular sheen flash */}
            <text
              x={anchorX}
              y={baselineY}
              transform={transformStr}
              style={{ fontFamily: '"Michroma", var(--font-display)' }}
              fontSize={fontSize}
              fontWeight="400"
              textAnchor={textAnchor}
              letterSpacing={letterSpacing}
              wordSpacing={wordSpacing}
              fill={`url(#${sheenId})`}
              stroke="none"
            >
              {text}
            </text>
          </g>

          {/* Crisp ultra-thin outer metallic keyline hugging glyph perimeter */}
          <text
            x={anchorX}
            y={baselineY}
            transform={transformStr}
            style={{ fontFamily: '"Michroma", var(--font-display)' }}
            fontSize={fontSize}
            fontWeight="400"
            textAnchor={textAnchor}
            letterSpacing={letterSpacing}
            wordSpacing={wordSpacing}
            fill="none"
            stroke={`url(#${rimId})`}
            strokeWidth="0.7"
            strokeLinejoin="round"
            opacity="0.92"
          >
            {text}
          </text>
        </g>

        {/* Pinpoint razor-sharp 4-point corner star flare sitting directly on the top-left bevel */}
        {withGlint && (
          <g transform={`translate(${glintX}, ${glintY}) scale(${glintScale})`}>
            <g className="chrome-glint">
              <circle cx="0" cy="0" r="14" fill={`url(#${flareId})`} />
              {/* Long needle-thin main crosshair rays */}
              <path
                d="M0,-22 L0.85,-1.2 L22,0 L0.85,1.2 L0,22 L-0.85,1.2 L-22,0 L-0.85,-1.2 Z"
                fill="#ffffff"
              />
              {/* Delicate secondary diagonal glint rays */}
              <path
                d="M0,-10 L0.6,-0.7 L10,0 L0.6,0.7 L0,10 L-0.6,0.7 L-10,0 L-0.6,-0.7 Z"
                fill="#e6f2ff"
                transform="rotate(45)"
                opacity="0.88"
              />
              <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
            </g>
          </g>
        )}
      </svg>
    </span>
  );
}
