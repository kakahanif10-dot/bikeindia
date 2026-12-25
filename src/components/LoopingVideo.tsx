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
 * Global single-active-video decoder pool:
 * Ensures at most 1 <video> element decodes and plays at any moment across
 * desktop and mobile so CPU, RAM, and bandwidth stay minimal under high traffic.
 */
const MAX_ACTIVE_VIDEOS = 1;

interface PoolEntry {
  id: string;
  priority: number; // higher wins: hover (3) > modal/explicit priority (2) > scrolled in-view (1)
  setGranted: (granted: boolean) => void;
}

const activePoolEntries = new Map<string, PoolEntry>();
let activePoolOrder: string[] = [];

function rebalanceVideoPool() {
  const candidates = activePoolOrder
    .map((id) => activePoolEntries.get(id))
    .filter((entry): entry is PoolEntry => Boolean(entry));

  const ranked = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return activePoolOrder.indexOf(b.id) - activePoolOrder.indexOf(a.id);
  });

  const winners = new Set<string>();
  for (let i = 0; i < ranked.length && winners.size < MAX_ACTIVE_VIDEOS; i++) {
    winners.add(ranked[i].id);
  }

  for (const entry of candidates) {
    entry.setGranted(winners.has(entry.id));
  }
}

function acquireVideoSlot(id: string, priority: number, setGranted: (granted: boolean) => void) {
  activePoolEntries.set(id, { id, priority, setGranted });
  activePoolOrder = activePoolOrder.filter((existing) => existing !== id);
  activePoolOrder.push(id);
  rebalanceVideoPool();
}

function releaseVideoSlot(id: string) {
  if (!activePoolEntries.has(id)) return;
  activePoolEntries.delete(id);
  activePoolOrder = activePoolOrder.filter((existing) => existing !== id);
  rebalanceVideoPool();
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
  /** Set true for the primary visible hero/showcase/modal video */
  priority?: boolean;
  /** Optional play/pause gate used by switchers */
  active?: boolean;
  /** When true, displays only the static poster image until hovered/focused */
  playOnHover?: boolean;
}

/**
 * Ultra-lightweight looping video engine for high-traffic pages:
 * 1. Always renders a static poster <img> with preload="none" on <video>.
 * 2. Allows at most 1 active <video> decoder across the entire page at a time.
 * 3. Releases evicted hardware decoders immediately (pause + remove src + load).
 * 4. Always non-blocking to pointer events (pointer-events-none) so parent buttons always work.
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
  playOnHover = false,
}: LoopingVideoProps) {
  const poolId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedFallback = fallbackSrc || src;

  const [activeSrc, setActiveSrc] = useState(src);
  const [inView, setInView] = useState(priority);
  const [hovered, setHovered] = useState(false);
  const [slotGranted, setSlotGranted] = useState(false);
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

  // Viewport visibility observer (only tracks when needed)
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(priority);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setInView(Boolean(entry?.isIntersecting));
      },
      {
        rootMargin: '40px 0px',
        threshold: 0.2,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [priority]);

  const wantsPlayback = active && (hovered || (!playOnHover && inView));
  const poolPriority = hovered ? 3 : priority ? 2 : 1;

  // Register/release the single global active video slot
  useEffect(() => {
    if (wantsPlayback) {
      acquireVideoSlot(poolId, poolPriority, (granted) => {
        setSlotGranted(granted);
        if (!granted) {
          setFrameReady(false);
        }
      });
    } else {
      setSlotGranted(false);
      setFrameReady(false);
      releaseVideoSlot(poolId);
    }

    return () => {
      releaseVideoSlot(poolId);
    };
  }, [wantsPlayback, poolPriority, poolId]);

  const shouldMountVideo = wantsPlayback && slotGranted;

  // Set inline attributes and drive playback strictly while holding the single slot
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldMountVideo) return;

    el.setAttribute('webkit-playsinline', 'true');
    el.setAttribute('x5-playsinline', 'true');
    el.muted = true;
    el.defaultMuted = true;

    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Ignore transient autoplay aborts during rapid scroll/hover changes
      });
    }

    return () => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Safe decoder cleanup
      }
    };
  }, [activeSrc, shouldMountVideo]);

  // Pause when browser tab is hidden to free CPU/battery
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
      onMouseEnter={playOnHover ? () => setHovered(true) : undefined}
      onMouseLeave={playOnHover ? () => setHovered(false) : undefined}
      className={`relative h-full w-full overflow-hidden bg-[#0b0b0d] transform-gpu ${
        playOnHover ? '' : 'pointer-events-none'
      }${filterClass}`}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover media-hdr"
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
          preload="none"
          onLoadedData={handleReady}
          onCanPlay={handleReady}
          onPlaying={handleReady}
          onError={handleError}
          className={`${className} pointer-events-none relative z-10 media-hdr transition-opacity duration-200 will-change-[opacity] ${
            frameReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
