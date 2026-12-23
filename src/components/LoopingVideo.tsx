import { useEffect, useRef, useState } from 'react';

/** Maps known fast/attached video URLs to their exact frame-0 JPEG poster for instant zero-blank painting. */
export function resolvePosterUrl(videoUrl: string, explicitPoster?: string): string | undefined {
  if (explicitPoster) return explicitPoster;
  if (videoUrl.includes('sunset-before') || videoUrl.includes('ride-before')) {
    return '/demos/posters/sunset-before.jpg';
  }
  if (videoUrl.includes('sunset-after') || videoUrl.includes('ride-after')) {
    return '/demos/posters/sunset-after.jpg';
  }
  if (videoUrl.includes('snow-before')) {
    return '/demos/posters/snow-before.jpg';
  }
  if (videoUrl.includes('snow-after')) {
    return '/demos/posters/snow-after.jpg';
  }
  if (videoUrl.includes('cabriolet') || videoUrl.includes('004746.118')) {
    return '/demos/posters/cabriolet.jpg';
  }
  if (videoUrl.includes('harley') || videoUrl.includes('004625.520')) {
    return '/demos/posters/harley.jpg';
  }
  if (videoUrl.includes('police-chase')) {
    return '/demos/posters/police-chase.jpg';
  }
  if (videoUrl.includes('bike-after')) {
    return '/demos/posters/bike-after.jpg';
  }
  if (videoUrl.includes('lighting-sunset') || videoUrl.includes('light-golden-sunset')) {
    return '/demos/posters/lighting-sunset.jpg';
  }
  if (videoUrl.includes('character-after')) {
    return '/demos/posters/character-after.jpg';
  }
  return undefined;
}

interface LoopingVideoProps {
  /** Direct fast-start MP4 URL */
  src: string;
  /** Optional fallback URL if src fails to load */
  fallbackSrc?: string;
  /** Exact frame-0 poster image painted instantly underneath so zero black frame ever flashes */
  posterSrc?: string;
  /** Subtle CSS filter applied while displaying a tinted mood clip */
  fallbackFilterClass?: string;
  className?: string;
  ariaLabel?: string;
  /** Set true for above-the-fold hero & active showcase videos to bypass IntersectionObserver and preload eagerly */
  priority?: boolean;
  /** Optional play/pause gate used by double-buffered switchers (keeps last frame visible when false) */
  active?: boolean;
}

/**
 * Ultra-smooth, zero-blank looping video engine:
 * 1. Instant pixel-matched poster backdrop eliminates black frames before first decode & on loop/seek.
 * 2. IntersectionObserver pauses offscreen cards to stay inside the browser's hardware decoder budget (60fps, no stutter).
 * 3. Smooth GPU-composited opacity fade-in once the first real video frame is decoded.
 */
export function LoopingVideo({
  src,
  fallbackSrc,
  posterSrc,
  fallbackFilterClass = '',
  className = '',
  ariaLabel,
  priority = false,
  active = true,
}: LoopingVideoProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedFallback = fallbackSrc || src;

  const [activeSrc, setActiveSrc] = useState(src);
  const [inView, setInView] = useState(priority);
  const [frameReady, setFrameReady] = useState(false);
  const fallbackAppliedRef = useRef(src === resolvedFallback);

  const posterUrl = resolvePosterUrl(activeSrc, posterSrc) || resolvePosterUrl(resolvedFallback);

  // Sync src prop changes cleanly without flashing blank
  useEffect(() => {
    if (src === activeSrc) return;
    setFrameReady(false);
    setActiveSrc(src);
    fallbackAppliedRef.current = src === resolvedFallback;
  }, [src, resolvedFallback, activeSrc]);

  // Viewport-aware hardware decoder budgeting for non-priority clips
  useEffect(() => {
    if (priority) {
      setInView(true);
      return;
    }
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setInView(Boolean(entry?.isIntersecting));
      },
      {
        rootMargin: '160px 80px',
        threshold: 0.01,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [priority]);

  // Drive playback strictly when visible + active so hardware video decoders never thrash
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const shouldPlay = (priority || inView) && active;
    el.muted = true;
    el.defaultMuted = true;

    if (shouldPlay) {
      // If frame is already cached/buffered, show immediately
      if (el.readyState >= 2) {
        setFrameReady(true);
      }
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Ignore transient autoplay abort errors during rapid scrolling/tab switching
        });
      }
    } else if (!el.paused) {
      el.pause();
    }
  }, [activeSrc, inView, priority, active]);

  // Resume smoothly if the browser tab regains focus
  useEffect(() => {
    const handleVisibility = () => {
      const el = videoRef.current;
      if (!el || document.hidden) return;
      if ((priority || inView) && active && el.paused) {
        el.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [priority, inView, active]);

  const handleReady = () => {
    setFrameReady(true);
  };

  const handleError = () => {
    if (fallbackAppliedRef.current || activeSrc === resolvedFallback) return;
    fallbackAppliedRef.current = true;
    setFrameReady(false);
    setActiveSrc(resolvedFallback);
  };

  const filterClass = fallbackFilterClass ? ` ${fallbackFilterClass}` : '';
  const shouldLoad = priority || inView;

  return (
    <div
      ref={containerRef}
      aria-label={ariaLabel}
      style={
        posterUrl
          ? {
              backgroundImage: `url("${posterUrl}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] transform-gpu ${filterClass}`}
    >
      <video
        ref={videoRef}
        src={shouldLoad ? activeSrc : undefined}
        poster={posterUrl}
        autoPlay={shouldLoad && active}
        loop
        muted
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        preload={priority ? 'auto' : shouldLoad ? 'metadata' : 'none'}
        onLoadedData={handleReady}
        onCanPlay={handleReady}
        onPlaying={handleReady}
        onError={handleError}
        className={`${className} transition-opacity duration-200 will-change-[opacity] ${
          frameReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
