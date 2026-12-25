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
 * In-memory RAM Blob URL cache for zero-latency looping & instant slide/tab switching.
 * Videos stream directly on first load (no startup delay) while caching into RAM in parallel
 * so subsequent plays/switches never hit the network or stall on HTTP range requests.
 */
const MAX_BLOB_CACHE_ENTRIES = 20;
const videoBlobCache = new Map<string, string>();
const inflightBlobFetches = new Map<string, Promise<string | null>>();
const preloadedPosters = new Set<string>();

function isCacheableLocalVideo(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && url.endsWith('.mp4');
}

function getCachedBlobUrl(url: string): string | undefined {
  const existing = videoBlobCache.get(url);
  if (!existing) return undefined;
  // Refresh LRU order
  videoBlobCache.delete(url);
  videoBlobCache.set(url, existing);
  return existing;
}

/** Pre-warms a poster image into the browser decode cache. */
export function prefetchPoster(videoUrl: string, explicitPoster?: string): void {
  if (typeof window === 'undefined') return;
  const poster = resolvePosterUrl(videoUrl, explicitPoster);
  if (!poster || preloadedPosters.has(poster)) return;
  preloadedPosters.add(poster);
  const img = new Image();
  img.decoding = 'async';
  img.src = poster;
}

/** Pre-warms an MP4 clip into RAM as a Blob URL so transitions & loops run at 0ms latency. */
export function prefetchVideo(url: string, explicitPoster?: string): Promise<string | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  prefetchPoster(url, explicitPoster);
  if (!isCacheableLocalVideo(url)) return Promise.resolve(null);

  const cached = getCachedBlobUrl(url);
  if (cached) return Promise.resolve(cached);

  const pending = inflightBlobFetches.get(url);
  if (pending) return pending;

  const task = fetch(url, { priority: 'low' as RequestPriority })
    .then(async (res) => {
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.size || blob.size > 6 * 1024 * 1024) return null;
      const typedBlob = blob.type === 'video/mp4' ? blob : new Blob([blob], { type: 'video/mp4' });
      const blobUrl = URL.createObjectURL(typedBlob);

      // Evict oldest LRU entry if cache exceeds cap (skip revoking immediately to avoid aborting active tags)
      if (videoBlobCache.size >= MAX_BLOB_CACHE_ENTRIES) {
        const oldestKey = videoBlobCache.keys().next().value;
        if (oldestKey) {
          const oldUrl = videoBlobCache.get(oldestKey);
          videoBlobCache.delete(oldestKey);
          if (oldUrl) {
            window.setTimeout(() => {
              try {
                URL.revokeObjectURL(oldUrl);
              } catch {
                // Safe revoke
              }
            }, 30_000);
          }
        }
      }

      videoBlobCache.set(url, blobUrl);
      return blobUrl;
    })
    .catch(() => null)
    .finally(() => {
      inflightBlobFetches.delete(url);
    });

  inflightBlobFetches.set(url, task);
  return task;
}

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * Shared registry of active looping videos: single lightweight watchdog, visibility wake,
 * and first-gesture unlock keep every visible video smoothly playing with zero listener leaks.
 */
const activeVideoRegistry = new Set<HTMLVideoElement>();
const modalExemptSet = new WeakSet<HTMLVideoElement>();
const inflightPlaySet = new WeakSet<HTMLVideoElement>();
let modalPauseCount = 0;
let globalListenersAttached = false;
let watchdogTimerId: number | null = null;
let detachGlobalListeners: (() => void) | null = null;

function isBlockedByModal(el: HTMLVideoElement): boolean {
  return modalPauseCount > 0 && !modalExemptSet.has(el);
}

/**
 * Pauses all non-exempt background looping videos while a heavy modal (e.g. Upload Editor)
 * is open so GPU/CPU decoders never hang the browser. Returns a cleanup function that resumes them.
 */
export function acquireModalPause(): () => void {
  modalPauseCount += 1;
  activeVideoRegistry.forEach((el) => {
    if (isBlockedByModal(el) && !el.paused) {
      el.pause();
    }
  });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    modalPauseCount = Math.max(0, modalPauseCount - 1);
    if (modalPauseCount === 0) {
      resumeAllActiveVideos();
    }
  };
}

function isElementRendered(el: HTMLVideoElement): boolean {
  if (!el.isConnected) return false;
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
  if (isBlockedByModal(el)) return;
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
          // Retried cleanly via media events, gesture unlock, or watchdog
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
  /** Called once a real pixel frame has been painted to the compositor */
  onFirstFrame?: () => void;
  /** Keep playing even while a modal has paused background page videos */
  allowWhileModalOpen?: boolean;
}

/**
 * Zero-blank, butter-smooth modern looping video engine:
 * 1. Uses RAM Blob cache (when already warm) for 0ms looping and slide switches.
 * 2. Uses requestVideoFrameCallback to guarantee real pixels are painted before fade-in (zero black flash).
 * 3. Uses isolated GPU compositor containment so video decoding never causes surrounding UI stutter.
 * 4. Self-heals silently if a browser ever pauses, stalls, or backgrounds a clip.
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
  onFirstFrame,
  allowWhileModalOpen = false,
}: LoopingVideoProps) {
  const videoRef = useRef<VideoWithRVFC | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const rvfcHandleRef = useRef<number | null>(null);
  const firstFrameFiredRef = useRef(false);
  const onFirstFrameRef = useRef(onFirstFrame);
  onFirstFrameRef.current = onFirstFrame;

  const resolvedFallback = fallbackSrc || src;
  const [logicalSrc, setLogicalSrc] = useState(src);
  const [playbackSrc, setPlaybackSrc] = useState(() => getCachedBlobUrl(src) || src);
  const [frameReady, setFrameReady] = useState(false);
  const fallbackAppliedRef = useRef(src === resolvedFallback);

  const posterUrl = resolvePosterUrl(logicalSrc, posterSrc) || resolvePosterUrl(resolvedFallback);

  const clearTimers = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const el = videoRef.current;
    if (el && rvfcHandleRef.current !== null && el.cancelVideoFrameCallback) {
      try {
        el.cancelVideoFrameCallback(rvfcHandleRef.current);
      } catch {
        // Ignore stale handle cancellation
      }
      rvfcHandleRef.current = null;
    }
  };

  const markPixelFrameReady = () => {
    setFrameReady(true);
    if (!firstFrameFiredRef.current) {
      firstFrameFiredRef.current = true;
      onFirstFrameRef.current?.();
    }
  };

  const scheduleFrameCommit = (el: VideoWithRVFC) => {
    if (firstFrameFiredRef.current && frameReady) return;
    if (typeof el.requestVideoFrameCallback === 'function') {
      if (rvfcHandleRef.current !== null) return;
      rvfcHandleRef.current = el.requestVideoFrameCallback(() => {
        rvfcHandleRef.current = null;
        markPixelFrameReady();
      });
    } else if (el.readyState >= 2) {
      markPixelFrameReady();
    }
  };

  const scheduleRetry = (el: HTMLVideoElement, delayMs = 200) => {
    if (!active || (typeof document !== 'undefined' && document.hidden)) return;
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
    }
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      if (active && videoRef.current === el) {
        safePlay(el);
      }
    }, delayMs);
  };

  // Sync src changes — grab RAM Blob immediately if warm, otherwise stream directly and warm RAM in background
  useEffect(() => {
    if (src === logicalSrc) {
      void prefetchVideo(src, posterSrc);
      return;
    }
    firstFrameFiredRef.current = false;
    setFrameReady(false);
    setLogicalSrc(src);
    fallbackAppliedRef.current = src === resolvedFallback;
    const warmBlob = getCachedBlobUrl(src);
    setPlaybackSrc(warmBlob || src);
    if (!warmBlob) {
      void prefetchVideo(src, posterSrc);
    }
  }, [src, resolvedFallback, logicalSrc, posterSrc]);

  // Warm the initial src into RAM on mount (without mid-play src swap flicker)
  useEffect(() => {
    void prefetchVideo(logicalSrc, posterSrc);
  }, [logicalSrc, posterSrc]);

  // Drive playback & register in shared watchdog
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (allowWhileModalOpen) {
      modalExemptSet.add(el);
    } else {
      modalExemptSet.delete(el);
    }

    enforceMutedInline(el);

    if (el.readyState >= 2) {
      scheduleFrameCommit(el);
    }

    if (active) {
      registerActiveVideo(el);
      if (!isBlockedByModal(el)) {
        safePlay(el);
        scheduleRetry(el, 320);
      } else if (!el.paused) {
        el.pause();
      }
    } else {
      unregisterActiveVideo(el);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (!el.paused) {
        el.pause();
      }
    }

    return () => {
      modalExemptSet.delete(el);
      unregisterActiveVideo(el);
      clearTimers();
    };
  }, [playbackSrc, active, allowWhileModalOpen]);

  // Handle responsive breakpoint switches (mobile <-> desktop display:none duplicates)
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
    const el = videoRef.current;
    if (!el) return;
    scheduleFrameCommit(el);
    if (active) {
      safePlay(el);
    }
  };

  const handlePlaying = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const el = videoRef.current;
    if (el) {
      scheduleFrameCommit(el);
    } else {
      markPixelFrameReady();
    }
  };

  const handlePause = () => {
    const el = videoRef.current;
    if (!el || !active || document.hidden || !isElementRendered(el)) return;
    scheduleRetry(el, 150);
  };

  const handleEnded = () => {
    const el = videoRef.current;
    if (!el || !active) return;
    // Allow native loop to run first; only force-reset if browser leaves el.ended true
    window.setTimeout(() => {
      if (videoRef.current === el && el.ended && active && !document.hidden) {
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek error
        }
        safePlay(el);
      }
    }, 120);
  };

  const handleStalled = () => {
    const el = videoRef.current;
    if (!el || !active || document.hidden) return;
    scheduleRetry(el, 350);
  };

  const handleError = () => {
    // If a revoked/stale blob failed, revert cleanly to logical HTTP URL first
    if (playbackSrc.startsWith('blob:')) {
      videoBlobCache.delete(logicalSrc);
      setPlaybackSrc(logicalSrc);
      return;
    }
    if (fallbackAppliedRef.current || logicalSrc === resolvedFallback) return;
    fallbackAppliedRef.current = true;
    firstFrameFiredRef.current = false;
    setFrameReady(false);
    setLogicalSrc(resolvedFallback);
    setPlaybackSrc(getCachedBlobUrl(resolvedFallback) || resolvedFallback);
  };

  const filterClass = fallbackFilterClass ? ` ${fallbackFilterClass}` : '';

  return (
    <div
      aria-label={ariaLabel}
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] isolate [contain:layout_paint_style] [transform:translateZ(0)]${filterClass}`}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          className="absolute inset-0 z-0 h-full w-full object-cover media-hdr [backface-visibility:hidden]"
        />
      )}
      <video
        ref={videoRef}
        src={playbackSrc}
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
        className={`${className} relative z-10 media-hdr [backface-visibility:hidden] transition-opacity duration-300 ease-out ${
          frameReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
