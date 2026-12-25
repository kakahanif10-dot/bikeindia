import { useEffect, useId, useRef, useState } from 'react';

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
  /** Stroke profile: bold tubular chrome for hero vs trimmer crisp rails for compact nav wordmark */
  chromeWeight?: 'hero' | 'nav';
  /** Measure actual rendered glyph bounds after font load to prevent right-edge clipping or excess slack */
  autoFitWidth?: boolean;
  /** Stretch SVG cleanly to 100% container width on mobile while preserving height ratio on sm+ */
  fullWidthMobile?: boolean;
}

/**
 * High-contrast bold 3D tubular mirror-chrome SVG typography matching the exact
 * hollow obsidian-and-pure-white automotive chrome motif:
 * 1. Wide outer blinding-white/silver sculpted bevel lip (expands glyph weight cleanly)
 * 2. Deep jet-black hollow recessed mirror channel separating outer rim & core ridge
 * 3. High-contrast liquid-chrome inner band (hard #FFFFFF / #020305 horizon flips, zero muddy gray)
 * 4. Razor inner specular ridge + crisp overhead white studio highlight + sweeping gleam
 * 5. Pinpoint needle-sharp 4-point corner star flare anchored directly on the top-left corner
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
  chromeWeight = 'hero',
  autoFitWidth = false,
  fullWidthMobile = false,
}: ChromeTextProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const boundsGroupRef = useRef<SVGGElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);

  useEffect(() => {
    if (!autoFitWidth || align === 'center') {
      setMeasuredWidth(null);
      return;
    }

    let cancelled = false;
    const measure = () => {
      if (cancelled || !boundsGroupRef.current) return;
      try {
        const bbox = boundsGroupRef.current.getBBox();
        if (bbox.width > 0 && Number.isFinite(bbox.width)) {
          const padRight = chromeWeight === 'nav' ? 12 : 18;
          setMeasuredWidth(Math.ceil(bbox.x + bbox.width + padRight));
        }
      } catch {
        // Ignore SVG measurement errors on hidden nodes
      }
    };

    measure();
    const rafId = window.requestAnimationFrame(measure);
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          window.requestAnimationFrame(measure);
        }
      });
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [
    autoFitWidth,
    align,
    text,
    stretchX,
    stretchY,
    letterSpacing,
    wordSpacing,
    fontSize,
    chromeWeight,
  ]);

  const effectiveViewBoxWidth =
    autoFitWidth && align !== 'center' && measuredWidth ? measuredWidth : viewBoxWidth;

  const outerRimId = `corim-${safeId}`;
  const coreFillId = `ccore-${safeId}`;
  const innerRidgeId = `ciridge-${safeId}`;
  const sheenId = `csheen-${safeId}`;
  const flareId = `cflare-${safeId}`;
  const filterId = `cflt-${safeId}`;

  const anchorX = align === 'center' ? effectiveViewBoxWidth / 2 : 14;
  const textAnchor = align === 'center' ? 'middle' : 'start';
  const baselineY = Math.round(viewBoxHeight * 0.77);

  const transformStr = `translate(${anchorX}, ${baselineY}) scale(${stretchX}, ${stretchY}) translate(${-anchorX}, ${-baselineY})`;

  // Tuned concentric tubular stroke stack: creates authentic bold hollow chrome rails
  const isNav = chromeWeight === 'nav';
  const outerLipStroke = isNav ? 3.2 : 4.6;
  const darkChannelStroke = isNav ? 1.85 : 2.65;
  const coreRidgeStroke = isNav ? 0.55 : 0.95;
  const innerWireStroke = isNav ? 0.35 : 0.52;

  const textProps = {
    x: anchorX,
    y: baselineY,
    transform: transformStr,
    style: { fontFamily: '"Michroma", var(--font-display)' },
    fontSize,
    fontWeight: 400,
    textAnchor,
    letterSpacing,
    wordSpacing,
  } as const;

  return (
    <span
      className={`pointer-events-none ${
        fullWidthMobile ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex'
      } max-w-full items-center align-middle ${className}`}
    >
      <span className="sr-only">{text}</span>
      <svg
        viewBox={`0 0 ${effectiveViewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio={align === 'center' ? 'xMidYMid meet' : 'xMinYMid meet'}
        aria-hidden="true"
        role="presentation"
        className={`pointer-events-none block ${
          fullWidthMobile ? 'h-auto w-full sm:h-[1em] sm:w-auto' : 'h-[1em] w-auto'
        } max-w-full overflow-visible`}
      >
        <defs>
          {/* Outer sculpted mirror-chrome lip: pure white top/bottom rails with crisp dark horizon cuts */}
          <linearGradient id={outerRimId} x1="0%" y1="0%" x2="8%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="14%" stopColor="#f3f7fd" />
            <stop offset="28%" stopColor="#9aa7b8" />
            <stop offset="40%" stopColor="#1b222c" />
            <stop offset="49%" stopColor="#ffffff" />
            <stop offset="56%" stopColor="#cfd9e6" />
            <stop offset="68%" stopColor="#262e3a" />
            <stop offset="82%" stopColor="#f2f7ff" />
            <stop offset="94%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#b4c0d0" />
          </linearGradient>

          {/* High-contrast obsidian-to-pure-white liquid-chrome horizon reflection for the central ridge */}
          <linearGradient id={coreFillId} x1="0%" y1="0%" x2="18%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="16%" stopColor="#eef4fc" />
            <stop offset="30%" stopColor="#3c4654" />
            <stop offset="42%" stopColor="#020305" />
            <stop offset="49%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#d5e0ed" />
            <stop offset="64%" stopColor="#040508" />
            <stop offset="78%" stopColor="#2c3440" />
            <stop offset="88%" stopColor="#f7faff" />
            <stop offset="100%" stopColor="#a7b4c6" />
          </linearGradient>

          {/* Razor pure-white & cool-ice internal bevel crest */}
          <linearGradient id={innerRidgeId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#d4e2f4" />
            <stop offset="46%" stopColor="#2b3340" />
            <stop offset="52%" stopColor="#ffffff" />
            <stop offset="72%" stopColor="#4c5768" />
            <stop offset="90%" stopColor="#f5f9ff" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>

          {/* Tight razor specular flash sweeping across letters */}
          <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="16%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="45.5%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="48.8%" stopColor="#e2efff" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="51.2%" stopColor="#e2efff" stopOpacity="0.45" />
            <stop offset="54.5%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="-1.1 0"
              to="1.1 0"
              dur="4.6s"
              repeatCount="indefinite"
            />
          </linearGradient>

          {/* Tight cold-white flare halo for pinpoint star glint */}
          <radialGradient id={flareId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="20%" stopColor="#f2f7ff" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#c4dcff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>

          {/* Sharp micro-specular chrome lighting (crisp, never muddy) */}
          <filter
            id={filterId}
            x="-10%"
            y="-22%"
            width="120%"
            height="144%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="bumpMap" />
            <feSpecularLighting
              in="bumpMap"
              surfaceScale="3.2"
              specularConstant="1.9"
              specularExponent="44"
              lightingColor="#ffffff"
              result="specTop"
            >
              <feDistantLight azimuth="238" elevation="56" />
            </feSpecularLighting>
            <feComposite in="specTop" in2="SourceAlpha" operator="in" result="specTopClip" />
            <feSpecularLighting
              in="bumpMap"
              surfaceScale="2.6"
              specularConstant="1.2"
              specularExponent="48"
              lightingColor="#dcecff"
              result="specBot"
            >
              <feDistantLight azimuth="52" elevation="44" />
            </feSpecularLighting>
            <feComposite in="specBot" in2="SourceAlpha" operator="in" result="specBotClip" />
            <feBlend in="SourceGraphic" in2="specTopClip" mode="screen" result="lit1" />
            <feBlend in="lit1" in2="specBotClip" mode="screen" result="lit2" />
            <feDropShadow
              in="lit2"
              dx="0"
              dy="0"
              stdDeviation="0.85"
              floodColor="#e6f1ff"
              floodOpacity="0.34"
              result="rimGlow"
            />
            <feDropShadow
              in="rimGlow"
              dx="0"
              dy="2"
              stdDeviation="1.8"
              floodColor="#000000"
              floodOpacity="0.95"
              result="final"
            />
          </filter>
        </defs>

        {/* Bold 3D Hollow Tubular Liquid-Chrome Stack */}
        <g ref={boundsGroupRef} filter={`url(#${filterId})`}>
          {/* 1. Outer bold pure-white/mirror-silver sculpted bevel lip */}
          <text
            {...textProps}
            fill="none"
            stroke={`url(#${outerRimId})`}
            strokeWidth={outerLipStroke}
            strokeLinejoin="round"
            strokeLinecap="round"
            paintOrder="stroke fill"
          >
            {text}
          </text>

          {/* 2. Deep jet-black recessed mirror channel carving the bold hollow chrome body */}
          <text
            {...textProps}
            fill="#020305"
            stroke="#020305"
            strokeWidth={darkChannelStroke}
            strokeLinejoin="round"
            strokeLinecap="round"
            paintOrder="stroke fill"
          >
            {text}
          </text>

          {/* 3. High-contrast obsidian/pure-white central liquid-chrome ridge */}
          <text
            {...textProps}
            fill={`url(#${coreFillId})`}
            stroke={`url(#${coreFillId})`}
            strokeWidth={coreRidgeStroke}
            strokeLinejoin="round"
            strokeLinecap="round"
            paintOrder="stroke fill"
          >
            {text}
          </text>

          {/* 4. Razor-sharp inner bright specular crest hugging every curved tube */}
          <text
            {...textProps}
            fill="none"
            stroke={`url(#${innerRidgeId})`}
            strokeWidth={innerWireStroke}
            strokeLinejoin="round"
            opacity="0.95"
          >
            {text}
          </text>

          {/* 5. Sweeping narrow pure-white mirror flash */}
          <text
            {...textProps}
            fill={`url(#${sheenId})`}
            stroke={`url(#${sheenId})`}
            strokeWidth={outerLipStroke * 0.85}
            strokeLinejoin="round"
            opacity="0.82"
          >
            {text}
          </text>
        </g>

        {/* Pinpoint razor-sharp 4-point corner star flare anchored directly on top-left corner */}
        {withGlint && (
          <g transform={`translate(${glintX}, ${glintY}) scale(${glintScale})`}>
            <g className="chrome-glint">
              <circle cx="0" cy="0" r="14" fill={`url(#${flareId})`} />
              {/* Razor needle main crosshair */}
              <path
                d="M0,-22 L0.8,-1.1 L22,0 L0.8,1.1 L0,22 L-0.8,1.1 L-22,0 L-0.8,-1.1 Z"
                fill="#ffffff"
              />
              {/* Crisp secondary diagonal glint rays */}
              <path
                d="M0,-10 L0.55,-0.65 L10,0 L0.55,0.65 L0,10 L-0.55,0.65 L-10,0 L-0.55,-0.65 Z"
                fill="#e8f3ff"
                transform="rotate(45)"
                opacity="0.9"
              />
              <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
            </g>
          </g>
        )}
      </svg>
    </span>
  );
}
