import { useEffect, useRef, useState } from 'react';

/** Maps known fast/attached video URLs to their crisp HDR HD poster frames for instant zero-blank painting. */
export function resolvePosterUrl(videoUrl: string, explicitPoster?: string): string | undefined {
  if (explicitPoster) return explicitPoster;
  if (videoUrl.includes('sunset-before') || videoUrl.includes('ride-before')) {
    return '/assets/hd/ride-before-hd.jpg';
  }
  if (videoUrl.includes('sunset-after') || videoUrl.includes('ride-after')) {
    return '/assets/hd/ride-after-hd.jpg';
  }
  if (videoUrl.includes('snow-before')) {
    return '/assets/hd/snow-before-hd.jpg';
  }
  if (videoUrl.includes('snow-after')) {
    return '/assets/hd/snow-after-hd.jpg';
  }
  if (videoUrl.includes('cabriolet') || videoUrl.includes('004746.118')) {
    return '/demos/posters/cabriolet.jpg';
  }
  if (videoUrl.includes('harley') || videoUrl.includes('004625.520')) {
    return '/demos/posters/harley.jpg';
  }
  if (videoUrl.includes('police-chase')) {
    return '/assets/hd/police-chase-hd.jpg';
  }
  if (videoUrl.includes('bike-before')) {
    return '/assets/hd/bike-before-hd.jpg';
  }
  if (videoUrl.includes('bike-after')) {
    return '/assets/hd/bike-after-hd.jpg';
  }
  if (videoUrl.includes('lighting-sunset') || videoUrl.includes('light-golden-sunset')) {
    return '/assets/hd/light-sunset-hd.jpg';
  }
  if (videoUrl.includes('light-before')) {
    return '/assets/hd/light-before-hd.jpg';
  }
  if (videoUrl.includes('character-before')) {
    return '/assets/hd/character-before-hd.jpg';
  }
  if (videoUrl.includes('character-after')) {
    return '/assets/hd/character-after-hd.jpg';
  }
  if (videoUrl.includes('fall-after')) {
    return '/assets/hd/fall-after-hd.jpg';
  }
  if (videoUrl.includes('car-before')) {
    return '/assets/hd/car-before-hd.jpg';
  }
  if (videoUrl.includes('car-after')) {
    return '/assets/hd/car-after-hd.jpg';
  }
  return undefined;
}

/**
 * Shared registry of all active looping videos so a single lightweight watchdog,
 * visibility handler, and user-gesture unlock keep every visible video playing smoothly
 * without ever stalling or remaining paused.
 */
const activeVideoRegistry = new Set<HTMLVideoElement>();
const inflightPlaySet = new WeakSet<HTMLVideoElement>();
let globalListenersAttached = false;
let watchdogTimerId: number | null = null;
let detachGlobalListeners: (() => void) | null = null;

function isElementRendered(el: HTMLVideoElement): boolean {
  if (!el.isConnected) return false;
  // Skip elements hidden inside responsive display:none containers (e.g. mobile vs desktop duplicates)
  return el.getClientRects().length > 0;
}

function enforceMutedInline(el: HTMLVideoElement) {
  el.muted = true;
  el.defaultMuted = true;
  el.loop = true;
  el.playsInline = true;
  if (!el.hasAttribute('muted')) el.setAttribute('muted', '');
  if (!el.hasAttribute('playsinline')) el.setAttribute('playsinline', '');
  el.setAttribute('webkit-playsinline', 'true');
  el.setAttribute('x5-playsinline', 'true');
}

function safePlay(el: HTMLVideoElement) {
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!isElementRendered(el)) return;
  enforceMutedInline(el);

  if (el.ended) {
    try {
      el.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }
  }

  if (!el.paused || inflightPlaySet.has(el)) return;

  inflightPlaySet.add(el);
  try {
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .catch(() => {
          // Will be retried by media events, user gesture unlock, or watchdog
        })
        .finally(() => {
          inflightPlaySet.delete(el);
        });
    } else {
      inflightPlaySet.delete(el);
    }
  } catch {
    inflightPlaySet.delete(el);
  }
}

function resumeAllActiveVideos() {
  if (typeof document !== 'undefined' && document.hidden) return;
  activeVideoRegistry.forEach((el) => {
    if (el.paused && isElementRendered(el)) {
      safePlay(el);
    }
  });
}

function ensureGlobalWatchdog() {
  if (typeof window === 'undefined' || globalListenersAttached) return;
  globalListenersAttached = true;

  const handleWake = () => {
    if (document.hidden) {
      activeVideoRegistry.forEach((el) => {
        if (!el.paused) el.pause();
      });
    } else {
      resumeAllActiveVideos();
    }
  };

  const handleGesture = () => {
    resumeAllActiveVideos();
  };

  document.addEventListener('visibilitychange', handleWake);
  window.addEventListener('focus', resumeAllActiveVideos);
  window.addEventListener('pageshow', resumeAllActiveVideos);
  window.addEventListener('pointerdown', handleGesture, { passive: true });
  window.addEventListener('touchstart', handleGesture, { passive: true });
  window.addEventListener('keydown', handleGesture, { passive: true });

  watchdogTimerId = window.setInterval(() => {
    resumeAllActiveVideos();
  }, 1500);

  detachGlobalListeners = () => {
    document.removeEventListener('visibilitychange', handleWake);
    window.removeEventListener('focus', resumeAllActiveVideos);
    window.removeEventListener('pageshow', resumeAllActiveVideos);
    window.removeEventListener('pointerdown', handleGesture);
    window.removeEventListener('touchstart', handleGesture);
    window.removeEventListener('keydown', handleGesture);
    if (watchdogTimerId !== null) {
      window.clearInterval(watchdogTimerId);
      watchdogTimerId = null;
    }
    detachGlobalListeners = null;
    globalListenersAttached = false;
  };
}

function registerActiveVideo(el: HTMLVideoElement) {
  ensureGlobalWatchdog();
  activeVideoRegistry.add(el);
}

function unregisterActiveVideo(el: HTMLVideoElement) {
  activeVideoRegistry.delete(el);
  if (activeVideoRegistry.size === 0 && detachGlobalListeners) {
    detachGlobalListeners();
  }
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
  /** Set true for above-the-fold hero or primary gallery videos */
  priority?: boolean;
  /** Optional play/pause gate used by switchers */
  active?: boolean;
}

/**
 * Always-playing, self-healing muted looping video engine:
 * - No decoder cap eviction, so all visible videos play smoothly together on desktop & mobile.
 * - Preloads smoothly with fast-start MP4s and recovers automatically if a browser pauses/stalls a video.
 * - Keeps responsive display:none duplicates paused so hardware decoders stay dedicated to visible clips.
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const resolvedFallback = fallbackSrc || src;

  const [activeSrc, setActiveSrc] = useState(src);
  const [frameReady, setFrameReady] = useState(false);
  const fallbackAppliedRef = useRef(src === resolvedFallback);

  const posterUrl = resolvePosterUrl(activeSrc, posterSrc) || resolvePosterUrl(resolvedFallback);

  const clearRetryTimer = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  const scheduleRetry = (el: HTMLVideoElement, delayMs = 200) => {
    if (!active || (typeof document !== 'undefined' && document.hidden)) return;
    clearRetryTimer();
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      if (active && videoRef.current === el) {
        safePlay(el);
      }
    }, delayMs);
  };

  useEffect(() => {
    if (src === activeSrc) return;
    setFrameReady(false);
    setActiveSrc(src);
    fallbackAppliedRef.current = src === resolvedFallback;
  }, [src, resolvedFallback, activeSrc]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    enforceMutedInline(el);

    if (el.readyState >= 2) {
      setFrameReady(true);
    }

    if (active) {
      registerActiveVideo(el);
      safePlay(el);
      scheduleRetry(el, 350);
    } else {
      unregisterActiveVideo(el);
      clearRetryTimer();
      if (!el.paused) {
        el.pause();
      }
    }

    return () => {
      unregisterActiveVideo(el);
      clearRetryTimer();
    };
  }, [activeSrc, active]);

  // Re-check playability if viewport resizes across responsive breakpoints (e.g. mobile <-> desktop)
  useEffect(() => {
    if (!active) return;
    const handleResize = () => {
      const el = videoRef.current;
      if (!el) return;
      if (isElementRendered(el)) {
        safePlay(el);
      } else if (!el.paused) {
        el.pause();
      }
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [active]);

  const handleReady = () => {
    setFrameReady(true);
    const el = videoRef.current;
    if (el && active) {
      safePlay(el);
    }
  };

  const handlePlaying = () => {
    clearRetryTimer();
    setFrameReady(true);
  };

  const handlePause = () => {
    const el = videoRef.current;
    if (!el || !active || document.hidden || !isElementRendered(el)) return;
    scheduleRetry(el, 150);
  };

  const handleEnded = () => {
    const el = videoRef.current;
    if (!el || !active) return;
    try {
      el.currentTime = 0;
    } catch {
      // Ignore seek error
    }
    safePlay(el);
  };

  const handleStalled = () => {
    const el = videoRef.current;
    if (!el || !active || document.hidden) return;
    scheduleRetry(el, 400);
  };

  const handleError = () => {
    if (fallbackAppliedRef.current || activeSrc === resolvedFallback) return;
    fallbackAppliedRef.current = true;
    setFrameReady(false);
    setActiveSrc(resolvedFallback);
  };

  const filterClass = fallbackFilterClass ? ` ${fallbackFilterClass}` : '';

  return (
    <div
      aria-label={ariaLabel}
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d]${filterClass}`}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover media-hdr"
        />
      )}
      <video
        ref={videoRef}
        src={activeSrc}
        poster={posterUrl}
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        preload={active ? 'auto' : 'metadata'}
        onLoadedData={handleReady}
        onCanPlay={handleReady}
        onCanPlayThrough={handleReady}
        onPlaying={handlePlaying}
        onPause={handlePause}
        onEnded={handleEnded}
        onStalled={handleStalled}
        onWaiting={handleStalled}
        onError={handleError}
        className={`${className} relative z-10 media-hdr transition-opacity duration-200 ${
          frameReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
