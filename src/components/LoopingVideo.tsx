import { useEffect, useRef, useState } from 'react';

interface LoopingVideoProps {
  /** Primary video URL (e.g. /demos/presets/<id>.mp4) */
  src: string;
  /** Guaranteed local attached real video fallback (BMW cabriolet or Harley-Davidson) */
  fallbackSrc: string;
  /** Subtle CSS filter applied only while displaying the fallback video */
  fallbackFilterClass?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Continuously looping muted inline <video> with guarded single-shot fallback.
 * Guarantees live moving footage even before custom renders are dropped into /public/demos/.
 */
export function LoopingVideo({
  src,
  fallbackSrc,
  fallbackFilterClass = '',
  className = '',
  ariaLabel,
}: LoopingVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeSrc, setActiveSrc] = useState(src);
  const [usingFallback, setUsingFallback] = useState(src === fallbackSrc);
  const fallbackAppliedRef = useRef(src === fallbackSrc);

  useEffect(() => {
    setActiveSrc(src);
    const same = src === fallbackSrc;
    setUsingFallback(same);
    fallbackAppliedRef.current = same;
  }, [src, fallbackSrc]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore browser autoplay interruption warnings
      });
    }
  }, [activeSrc]);

  const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (usingFallback && el.currentSrc.includes('004625.520') && el.duration > 6 && el.currentTime < 2) {
      try {
        el.currentTime = 4.5;
      } catch {
        // Ignore seek errors on unbuffered streams
      }
    }
  };

  const handleError = () => {
    if (fallbackAppliedRef.current) return;
    fallbackAppliedRef.current = true;
    setUsingFallback(true);
    setActiveSrc(fallbackSrc);
  };

  return (
    <video
      ref={videoRef}
      src={activeSrc}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      aria-label={ariaLabel}
      onLoadedMetadata={handleLoadedMetadata}
      onError={handleError}
      className={`${className} ${usingFallback && fallbackFilterClass ? fallbackFilterClass : ''}`.trim()}
    />
  );
}
