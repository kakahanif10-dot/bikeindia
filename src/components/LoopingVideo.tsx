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
 * Mobile hardware-decoder pool:
 * Android WebView/Chrome typically allows only 4-6 concurrent video decoders.
 * Desktop browsers are unrestricted; mobile keeps up to 4 prioritized active slots.
 */
const MAX_MOBILE_ACTIVE_VIDEOS = 4;

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 768 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
  );
}

interface PoolEntry {
  id: string;
  priority: number;
  setGranted: (granted: boolean) => void;
}

const activePoolEntries = new Map<string, PoolEntry>();
let activePoolOrder: string[] = [];

function rebalanceMobilePool() {
  const candidates = activePoolOrder
    .map((id) => activePoolEntries.get(id))
    .filter((entry): entry is PoolEntry => Boolean(entry));

  const ranked = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return activePoolOrder.indexOf(b.id) - activePoolOrder.indexOf(a.id);
  });

  const winners = new Set<string>();
  for (let i = 0; i < ranked.length && winners.size < MAX_MOBILE_ACTIVE_VIDEOS; i++) {
    winners.add(ranked[i].id);
  }

  for (const entry of candidates) {
    entry.setGranted(winners.has(entry.id));
  }
}

function acquireMobileSlot(id: string, priority: number, setGranted: (granted: boolean) => void) {
  activePoolEntries.set(id, { id, priority, setGranted });
  activePoolOrder = activePoolOrder.filter((existing) => existing !== id);
  activePoolOrder.push(id);
  rebalanceMobilePool();
}

function releaseMobileSlot(id: string) {
  if (!activePoolEntries.has(id)) return;
  activePoolEntries.delete(id);
  activePoolOrder = activePoolOrder.filter((existing) => existing !== id);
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
  /** Set true for above-the-fold hero videos */
  priority?: boolean;
  /** Optional play/pause gate used by switchers */
  active?: boolean;
}

/**
 * Looping muted preview video engine:
 * - Unrestricted playback on desktop browsers.
 * - Mobile uses an active decoder pool capped at 4 concurrent slots to prevent WebView OOM.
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
  const mobile = isMobileDevice();

  const [activeSrc, setActiveSrc] = useState(src);
  const [inView, setInView] = useState(priority || !mobile);
  const [slotGranted, setSlotGranted] = useState(!mobile);
  const [frameReady, setFrameReady] = useState(false);
  const fallbackAppliedRef = useRef(src === resolvedFallback);

  const posterUrl = resolvePosterUrl(activeSrc, posterSrc) || resolvePosterUrl(resolvedFallback);

  useEffect(() => {
    if (src === activeSrc) return;
    setFrameReady(false);
    setActiveSrc(src);
    fallbackAppliedRef.current = src === resolvedFallback;
  }, [src, resolvedFallback, activeSrc]);

  useEffect(() => {
    if (!mobile) {
      setInView(true);
      setSlotGranted(true);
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
        rootMargin: '80px 0px',
        threshold: 0.15,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [mobile]);

  const wantsPlayback = active && inView;
  const poolPriority = priority ? 2 : 1;

  useEffect(() => {
    if (!mobile) {
      setSlotGranted(true);
      return;
    }

    if (wantsPlayback) {
      acquireMobileSlot(poolId, poolPriority, (granted) => {
        setSlotGranted(granted);
        if (!granted) {
          setFrameReady(false);
        }
      });
    } else {
      setSlotGranted(false);
      setFrameReady(false);
      releaseMobileSlot(poolId);
    }

    return () => {
      releaseMobileSlot(poolId);
    };
  }, [mobile, wantsPlayback, poolPriority, poolId]);

  const shouldMountVideo = !mobile || (wantsPlayback && slotGranted);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldMountVideo) return;

    el.setAttribute('webkit-playsinline', 'true');
    el.setAttribute('x5-playsinline', 'true');
    el.muted = true;
    el.defaultMuted = true;

    if (active) {
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Ignore transient autoplay aborts
        });
      }
    } else {
      el.pause();
    }

    return () => {
      if (mobile) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          // Safe decoder cleanup
        }
      }
    };
  }, [activeSrc, shouldMountVideo, active, mobile]);

  useEffect(() => {
    const handleVisibility = () => {
      const el = videoRef.current;
      if (!el) return;
      if (document.hidden) {
        if (!el.paused) el.pause();
      } else if (shouldMountVideo && active && el.paused) {
        el.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [shouldMountVideo, active]);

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
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] transform-gpu${filterClass}`}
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
      {shouldMountVideo && (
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
          preload={priority ? 'metadata' : 'none'}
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
