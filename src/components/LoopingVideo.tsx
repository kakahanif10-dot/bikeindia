import { useEffect, useId, useRef, useState } from 'react';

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
 * Mobile hardware decoder guard:
 * iOS Safari and Android Chrome typically crash, freeze, or stall when more than 4–6
 * H.264 <video> elements hold active hardware decoders simultaneously.
 * On Windows/desktop this pool is bypassed so desktop playback stays 100% unchanged.
 */
const MAX_MOBILE_ACTIVE_VIDEOS = 4;

interface PoolEntry {
  id: string;
  priority: boolean;
  setGranted: (granted: boolean) => void;
}

const mobilePoolEntries = new Map<string, PoolEntry>();
let mobilePoolOrder: string[] = [];

function isMobileVideoBudget(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(max-width: 1023px), (pointer: coarse)').matches;
}

function rebalanceMobilePool() {
  const candidates = mobilePoolOrder
    .map((id) => mobilePoolEntries.get(id))
    .filter((entry): entry is PoolEntry => Boolean(entry));

  // Keep priority (hero / active showcase) videos first, then most recently entered visible cards.
  const priorityEntries = candidates.filter((e) => e.priority);
  const regularEntries = candidates.filter((e) => !e.priority);

  const winners = new Set<string>();
  for (let i = priorityEntries.length - 1; i >= 0 && winners.size < MAX_MOBILE_ACTIVE_VIDEOS; i--) {
    winners.add(priorityEntries[i].id);
  }
  for (let i = regularEntries.length - 1; i >= 0 && winners.size < MAX_MOBILE_ACTIVE_VIDEOS; i--) {
    winners.add(regularEntries[i].id);
  }

  for (const entry of candidates) {
    entry.setGranted(winners.has(entry.id));
  }
}

function acquireMobileSlot(id: string, priority: boolean, setGranted: (granted: boolean) => void) {
  mobilePoolEntries.set(id, { id, priority, setGranted });
  mobilePoolOrder = mobilePoolOrder.filter((existing) => existing !== id);
  mobilePoolOrder.push(id);
  rebalanceMobilePool();
}

function releaseMobileSlot(id: string) {
  if (!mobilePoolEntries.has(id)) return;
  mobilePoolEntries.delete(id);
  mobilePoolOrder = mobilePoolOrder.filter((existing) => existing !== id);
  rebalanceMobilePool();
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
 * Ultra-smooth, HDR-crisp, mobile-crash-safe looping video engine:
 * 1. Instant HD/HDR poster backdrop eliminates black frames before first decode & when evicted on mobile.
 * 2. IntersectionObserver pauses offscreen cards to save battery & decoder budget.
 * 3. On mobile/coarse-pointer viewports, caps active hardware video decoders at 4 & cleanly unloads evicted src attributes.
 * 4. Desktop/Windows bypasses the mobile cap for identical, zero-compromise playback.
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
  const poolId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedFallback = fallbackSrc || src;

  const [activeSrc, setActiveSrc] = useState(src);
  const [inView, setInView] = useState(priority);
  const [isMobile, setIsMobile] = useState(() => isMobileVideoBudget());
  const [mobileSlotGranted, setMobileSlotGranted] = useState(!isMobileVideoBudget());
  const [frameReady, setFrameReady] = useState(false);
  const fallbackAppliedRef = useRef(src === resolvedFallback);

  const posterUrl = resolvePosterUrl(activeSrc, posterSrc) || resolvePosterUrl(resolvedFallback);

  // Track responsive viewport/pointer changes for mobile decoder budgeting
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 1023px), (pointer: coarse)');
    const sync = () => {
      const mobileNow = mq.matches;
      setIsMobile(mobileNow);
      if (!mobileNow) {
        releaseMobileSlot(poolId);
        setMobileSlotGranted(true);
      }
    };
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, [poolId]);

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
        rootMargin: isMobile ? '90px 40px' : '160px 80px',
        threshold: 0.01,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [priority, isMobile]);

  const wantsPlayback = (priority || inView) && active;

  // Register/release slot in the mobile decoder pool
  useEffect(() => {
    if (!isMobile) {
      setMobileSlotGranted(true);
      return;
    }

    if (wantsPlayback) {
      acquireMobileSlot(poolId, priority, (granted) => {
        setMobileSlotGranted(granted);
        if (!granted) {
          setFrameReady(false);
        }
      });
    } else {
      setMobileSlotGranted(false);
      setFrameReady(false);
      releaseMobileSlot(poolId);
    }

    return () => {
      releaseMobileSlot(poolId);
    };
  }, [isMobile, wantsPlayback, priority, poolId]);

  const shouldLoad = isMobile ? wantsPlayback && mobileSlotGranted : priority || inView;

  // Explicitly set WebKit/X5 inline playback attributes for older iOS & Android WebViews
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.setAttribute('webkit-playsinline', 'true');
    el.setAttribute('x5-playsinline', 'true');
  }, [shouldLoad]);

  // Drive playback strictly when allowed; cleanly release mobile decoder on eviction/unmount
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const shouldPlay = shouldLoad && active;
    el.muted = true;
    el.defaultMuted = true;

    if (shouldPlay) {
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

    return () => {
      if (isMobile) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          // Safe mobile decoder cleanup
        }
      }
    };
  }, [activeSrc, shouldLoad, active, isMobile]);

  // Resume smoothly if the browser tab regains focus
  useEffect(() => {
    const handleVisibility = () => {
      const el = videoRef.current;
      if (!el || document.hidden) return;
      if (shouldLoad && active && el.paused) {
        el.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [shouldLoad, active]);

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

  return (
    <div
      ref={containerRef}
      aria-label={ariaLabel}
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] transform-gpu ${filterClass}`}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover media-hdr"
        />
      )}
      {shouldLoad && (
        <video
          ref={videoRef}
          src={activeSrc}
          poster={posterUrl}
          autoPlay={active}
          loop
          muted
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          preload={priority ? 'auto' : 'metadata'}
          onLoadedData={handleReady}
          onCanPlay={handleReady}
          onPlaying={handleReady}
          onError={handleError}
          className={`${className} relative z-10 media-hdr transition-opacity duration-200 will-change-[opacity] ${
            frameReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
