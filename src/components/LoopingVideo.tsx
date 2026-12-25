import { memo, useEffect, useRef, useState } from 'react';

/**
 * Maps known video URLs to zero-B-frame (-bf 0), dense-GOP, audio-free, fast-start
 * HDR-baked MP4 streams inside /demos/smooth/ for true 0ms loop wrap & zero-copy GPU overlays.
 */
export function resolveSmoothVideoUrl(videoUrl: string): string {
  if (!videoUrl) return videoUrl;
  if (videoUrl.includes('/demos/smooth/')) return videoUrl;
  if (videoUrl.includes('sunset-before') || videoUrl.includes('ride-before')) {
    return '/demos/smooth/ride-before.mp4';
  }
  if (videoUrl.includes('sunset-after') || videoUrl.includes('ride-after')) {
    return '/demos/smooth/ride-after.mp4';
  }
  if (videoUrl.includes('police-chase')) {
    return '/demos/smooth/police-chase.mp4';
  }
  if (videoUrl.includes('character-before')) {
    return '/demos/smooth/character-before.mp4';
  }
  if (videoUrl.includes('character-after')) {
    return '/demos/smooth/character-after.mp4';
  }
  if (videoUrl.includes('bike-before')) {
    return '/demos/smooth/bike-before.mp4';
  }
  if (videoUrl.includes('bike-after')) {
    return '/demos/smooth/bike-after.mp4';
  }
  if (videoUrl.includes('snow-before')) {
    return '/demos/smooth/snow-before.mp4';
  }
  if (videoUrl.includes('snow-after')) {
    return '/demos/smooth/snow-after.mp4';
  }
  if (videoUrl.includes('light-before')) {
    return '/demos/smooth/light-before.mp4';
  }
  if (videoUrl.includes('lighting-sunset') || videoUrl.includes('light-golden-sunset')) {
    return '/demos/smooth/light-sunset.mp4';
  }
  if (videoUrl.includes('car-before')) {
    return '/demos/smooth/car-before.mp4';
  }
  if (videoUrl.includes('car-after')) {
    return '/demos/smooth/car-after.mp4';
  }
  if (videoUrl.includes('fall-after')) {
    return '/demos/smooth/fall-after.mp4';
  }
  return videoUrl;
}

/** Maps known video URLs to their crisp HD poster frames for instant zero-blank painting. */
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
  if (videoUrl.includes('lighting-sunset') || videoUrl.includes('light-golden-sunset') || videoUrl.includes('light-sunset')) {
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
 * LRU in-memory RAM Blob cache for pre-warming UPCOMING/INACTIVE clips only.
 * Never double-downloads an actively streaming <video> element.
 */
const MAX_BLOB_CACHE_ENTRIES = 16;
const videoBlobCache = new Map<string, string>();
const inflightBlobFetches = new Map<string, Promise<string | null>>();
const preloadedPosters = new Set<string>();

function isCacheableLocalVideo(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && url.endsWith('.mp4');
}

function getCachedBlobUrl(url: string): string | undefined {
  const existing = videoBlobCache.get(url);
  if (!existing) return undefined;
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

/** Pre-warms an upcoming/inactive MP4 clip into RAM as a Blob URL for 0ms slide/tab switches. */
export function prefetchVideo(url: string, explicitPoster?: string): Promise<string | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const smoothUrl = resolveSmoothVideoUrl(url);
  prefetchPoster(smoothUrl, explicitPoster);
  if (!isCacheableLocalVideo(smoothUrl)) return Promise.resolve(null);

  const cached = getCachedBlobUrl(smoothUrl);
  if (cached) return Promise.resolve(cached);

  const pending = inflightBlobFetches.get(smoothUrl);
  if (pending) return pending;

  const task = fetch(smoothUrl, { priority: 'low' as RequestPriority })
    .then(async (res) => {
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.size || blob.size > 5 * 1024 * 1024) return null;
      const typedBlob = blob.type === 'video/mp4' ? blob : new Blob([blob], { type: 'video/mp4' });
      const blobUrl = URL.createObjectURL(typedBlob);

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

      videoBlobCache.set(smoothUrl, blobUrl);
      return blobUrl;
    })
    .catch(() => null)
    .finally(() => {
      inflightBlobFetches.delete(smoothUrl);
    });

  inflightBlobFetches.set(smoothUrl, task);
  return task;
}

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

interface VideoEntry {
  el: HTMLVideoElement;
  wantPlay: boolean;
  inViewport: boolean;
  priority: boolean;
}

/**
 * High-tech shared scheduler using a single IntersectionObserver (ZERO setInterval/getClientRects reflow).
 * Keeps visible/near-viewport videos locked on hardware decoders without exhausting the GPU decoder pool.
 */
const registry = new Map<HTMLVideoElement, VideoEntry>();
const modalExemptSet = new WeakSet<HTMLVideoElement>();
const inflightPlaySet = new WeakSet<HTMLVideoElement>();
let modalPauseCount = 0;
let sharedObserver: IntersectionObserver | null = null;
let globalListenersAttached = false;
let detachGlobalListeners: (() => void) | null = null;

function isBlockedByModal(el: HTMLVideoElement): boolean {
  return modalPauseCount > 0 && !modalExemptSet.has(el);
}

function shouldPlayEntry(entry: VideoEntry): boolean {
  if (typeof document !== 'undefined' && document.hidden) return false;
  if (!entry.el.isConnected || !entry.wantPlay) return false;
  if (isBlockedByModal(entry.el)) return false;
  // Exempt modal videos always play regardless of observer timing
  if (modalExemptSet.has(entry.el)) return true;
  // Skip hidden display:none responsive duplicates cleanly
  if (entry.el.offsetParent === null && window.getComputedStyle(entry.el).position !== 'fixed') {
    return false;
  }
  return entry.inViewport;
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

function attemptPlay(el: HTMLVideoElement) {
  const entry = registry.get(el);
  if (!entry || !shouldPlayEntry(entry)) return;
  enforceMutedInline(el);

  if (el.ended) {
    try {
      el.currentTime = 0;
    } catch {
      // Ignore pre-metadata seek error
    }
  }

  if (!el.paused || inflightPlaySet.has(el)) return;

  inflightPlaySet.add(el);
  try {
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.catch(() => {
        // Unlocked on next gesture / ready event
      }).finally(() => {
        inflightPlaySet.delete(el);
      });
    } else {
      inflightPlaySet.delete(el);
    }
  } catch {
    inflightPlaySet.delete(el);
  }
}

function syncEntryPlayback(entry: VideoEntry) {
  if (shouldPlayEntry(entry)) {
    attemptPlay(entry.el);
  } else if (!entry.el.paused) {
    entry.el.pause();
  }
}

function resumeAllEligibleVideos() {
  if (typeof document !== 'undefined' && document.hidden) return;
  registry.forEach((entry) => {
    syncEntryPlayback(entry);
  });
}

/**
 * Leak-proof ref-counted pause lock used when the Upload Editor modal opens so background
 * videos yield GPU decoders completely and resume instantaneously on close.
 */
export function acquireModalPause(): () => void {
  modalPauseCount += 1;
  registry.forEach((entry) => {
    if (isBlockedByModal(entry.el) && !entry.el.paused) {
      entry.el.pause();
    }
  });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    modalPauseCount = Math.max(0, modalPauseCount - 1);
    if (modalPauseCount === 0) {
      resumeAllEligibleVideos();
    }
  };
}

function ensureObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const obsEntry of entries) {
          const el = obsEntry.target as HTMLVideoElement;
          const item = registry.get(el);
          if (!item) continue;
          item.inViewport = obsEntry.isIntersecting;
          syncEntryPlayback(item);
        }
      },
      {
        rootMargin: '420px 0px',
        threshold: 0.01,
      }
    );
  }
  return sharedObserver;
}

function ensureGlobalListeners() {
  if (typeof window === 'undefined' || globalListenersAttached) return;
  globalListenersAttached = true;

  const handleWake = () => {
    if (document.hidden) {
      registry.forEach((entry) => {
        if (!entry.el.paused) entry.el.pause();
      });
    } else {
      resumeAllEligibleVideos();
    }
  };

  const handleGesture = () => {
    resumeAllEligibleVideos();
  };

  const handleResize = () => {
    resumeAllEligibleVideos();
  };

  document.addEventListener('visibilitychange', handleWake);
  window.addEventListener('focus', resumeAllEligibleVideos);
  window.addEventListener('pageshow', resumeAllEligibleVideos);
  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('pointerdown', handleGesture, { passive: true, once: true });
  window.addEventListener('touchstart', handleGesture, { passive: true, once: true });

  detachGlobalListeners = () => {
    document.removeEventListener('visibilitychange', handleWake);
    window.removeEventListener('focus', resumeAllEligibleVideos);
    window.removeEventListener('pageshow', resumeAllEligibleVideos);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('pointerdown', handleGesture);
    window.removeEventListener('touchstart', handleGesture);
    sharedObserver?.disconnect();
    sharedObserver = null;
    detachGlobalListeners = null;
    globalListenersAttached = false;
  };
}

function registerVideo(el: HTMLVideoElement, wantPlay: boolean, priority: boolean) {
  ensureGlobalListeners();
  const observer = ensureObserver();
  const existing = registry.get(el);
  if (existing) {
    existing.wantPlay = wantPlay;
    existing.priority = priority;
    syncEntryPlayback(existing);
    return;
  }

  const entry: VideoEntry = {
    el,
    wantPlay,
    // Assume visible initially for priority above-the-fold clips (zero waiting for first IO tick)
    inViewport: priority || !observer,
    priority,
  };
  registry.set(el, entry);
  observer?.observe(el);
  syncEntryPlayback(entry);
}

function unregisterVideo(el: HTMLVideoElement) {
  sharedObserver?.unobserve(el);
  registry.delete(el);
  if (registry.size === 0 && detachGlobalListeners) {
    detachGlobalListeners();
  }
}

interface LoopingVideoProps {
  /** Direct MP4 URL (automatically mapped to zero-B-frame /demos/smooth/ when available) */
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
 * High-tech zero-copy hardware-overlay looping video player:
 * 1. Automatically uses zero-B-frame (-bf 0), dense-GOP, audio-free, HDR-baked MP4 streams.
 * 2. Drops CSS filter from <video> so Chromium promotes playback to zero-copy hardware overlays.
 * 3. Uses a single shared IntersectionObserver (zero setInterval/getClientRects layout thrashing).
 * 4. Uses requestVideoFrameCallback for exact compositor frame commit with zero black flash.
 */
export const LoopingVideo = memo(function LoopingVideo({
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
  const fallbackStageRef = useRef(0);
  const onFirstFrameRef = useRef(onFirstFrame);
  onFirstFrameRef.current = onFirstFrame;

  const smoothPrimary = resolveSmoothVideoUrl(src);
  const smoothFallback = fallbackSrc ? resolveSmoothVideoUrl(fallbackSrc) : src;

  const [logicalSrc, setLogicalSrc] = useState(smoothPrimary);
  const [playbackSrc, setPlaybackSrc] = useState(() => getCachedBlobUrl(smoothPrimary) || smoothPrimary);
  const [frameReady, setFrameReady] = useState(false);

  const posterUrl =
    resolvePosterUrl(src, posterSrc) ||
    resolvePosterUrl(logicalSrc) ||
    (fallbackSrc ? resolvePosterUrl(fallbackSrc) : undefined);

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
        // Ignore stale handle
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

  const scheduleRetry = (el: HTMLVideoElement, delayMs = 220) => {
    if (!active || (typeof document !== 'undefined' && document.hidden)) return;
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
    }
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      if (active && videoRef.current === el) {
        attemptPlay(el);
      }
    }, delayMs);
  };

  // Sync src changes — grab RAM Blob immediately if warm, otherwise stream directly (NO double-fetch)
  useEffect(() => {
    const nextSmooth = resolveSmoothVideoUrl(src);
    if (nextSmooth === logicalSrc) return;
    firstFrameFiredRef.current = false;
    fallbackStageRef.current = 0;
    setFrameReady(false);
    setLogicalSrc(nextSmooth);
    const warmBlob = getCachedBlobUrl(nextSmooth);
    setPlaybackSrc(warmBlob || nextSmooth);
  }, [src, logicalSrc]);

  // Register & drive playback via shared IntersectionObserver scheduler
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

    registerVideo(el, active, priority || allowWhileModalOpen);

    return () => {
      modalExemptSet.delete(el);
      unregisterVideo(el);
      clearTimers();
    };
  }, [playbackSrc, active, priority, allowWhileModalOpen]);

  const handleReady = () => {
    const el = videoRef.current;
    if (!el) return;
    scheduleFrameCommit(el);
    if (active) {
      attemptPlay(el);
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

  const handleEnded = () => {
    const el = videoRef.current;
    if (!el || !active) return;
    // Safety fallback only if a browser ignores native loop
    window.setTimeout(() => {
      if (videoRef.current === el && el.ended && active && !document.hidden) {
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek error
        }
        attemptPlay(el);
      }
    }, 60);
  };

  const handleStalled = () => {
    const el = videoRef.current;
    if (!el || !active || document.hidden) return;
    scheduleRetry(el, 300);
  };

  const handleError = () => {
    // 1. If a stale blob URL failed, revert cleanly to HTTP smooth URL
    if (playbackSrc.startsWith('blob:')) {
      videoBlobCache.delete(logicalSrc);
      setPlaybackSrc(logicalSrc);
      return;
    }
    // 2. Fall back from /demos/smooth/* to original src or fallbackSrc
    const candidates = [src, smoothFallback, fallbackSrc].filter(
      (u): u is string => Boolean(u && u !== logicalSrc)
    );
    const nextUrl = candidates[fallbackStageRef.current];
    if (!nextUrl) return;
    fallbackStageRef.current += 1;
    firstFrameFiredRef.current = false;
    setFrameReady(false);
    setLogicalSrc(nextUrl);
    setPlaybackSrc(getCachedBlobUrl(nextUrl) || nextUrl);
  };

  const filterClass = fallbackFilterClass ? ` ${fallbackFilterClass}` : '';

  return (
    <div
      aria-label={ariaLabel}
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] isolate [contain:strict]${filterClass}`}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover media-hdr"
        />
      )}
      <video
        ref={videoRef}
        src={playbackSrc}
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        preload={priority || active ? 'auto' : 'metadata'}
        onLoadedData={handleReady}
        onCanPlay={handleReady}
        onPlaying={handlePlaying}
        onEnded={handleEnded}
        onStalled={handleStalled}
        onError={handleError}
        className={`${className} relative z-10 [transform:translate3d(0,0,0)] transition-opacity duration-200 ease-out ${
          frameReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
});
