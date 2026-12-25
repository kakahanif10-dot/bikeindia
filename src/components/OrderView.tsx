import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Download,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VideoOrder } from '../types';
import { formatOrderTimestamp, getOrderStatusMeta } from '../utils/studio';

interface OrderViewProps {
  orderId: string;
  onNavigate: (path: string) => void;
}

const VIRAL_CAPTION_TEXT =
  'Made with NextWallStreet — swapped my raw clip straight from my phone.';

const RENDER_STAGES = [
  {
    index: 0,
    title: 'Locking Vehicle & Wheel Geometry',
    detail: 'Pinning exact chassis, paint reflections, exhaust chrome, spokes, and rider frame-by-frame.',
  },
  {
    index: 1,
    title: 'Simulating Lighting & Haze',
    detail: 'Computing natural daylight, fog, or sodium-vapor reflections across paint and glass.',
  },
  {
    index: 2,
    title: 'Rendering 4K Video-to-Video',
    detail: 'Encoding seamless motion with temporal stability and raw camera grain.',
  },
];

function CustomVideoPlayer({
  src,
  downloadName,
  watermarkRequired,
}: {
  src: string;
  downloadName: string;
  watermarkRequired: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  };

  const handleFullscreen = () => {
    const v = videoRef.current;
    if (v?.requestFullscreen) {
      void v.requestFullscreen();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const next = Number(e.target.value);
    v.currentTime = (next / 100) * v.duration;
    setProgress(next);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(VIRAL_CAPTION_TEXT);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = VIRAL_CAPTION_TEXT;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-[#2a2a2e] bg-black">
        <video
          ref={videoRef}
          src={src}
          muted={isMuted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={() => {
            const v = videoRef.current;
            if (!v || !v.duration) return;
            setProgress((v.currentTime / v.duration) * 100);
          }}
          className="aspect-video w-full object-contain bg-black"
        />

        {watermarkRequired && (
          <div
            data-testid="watermark-badge"
            className="pointer-events-none absolute right-3 top-3 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 font-mono text-[10px] tracking-wide text-zinc-200 backdrop-blur-sm"
          >
            Powered by NextWallStreet
          </div>
        )}

        <div className="flex items-center gap-3 border-t border-[#222224] bg-[#0b0b0d]/95 px-4 py-2.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#2a2a2e] bg-white/5 text-zinc-100 hover:bg-[#C8FF00] hover:text-[#050505] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={handleSeek}
            aria-label="Seek video progress"
            className="h-1 flex-1 accent-[#C8FF00] cursor-pointer"
          />

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute video' : 'Mute video'}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#2a2a2e] bg-white/5 text-zinc-200 hover:text-white cursor-pointer"
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Fullscreen video"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#2a2a2e] bg-white/5 text-zinc-200 hover:text-white cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <a
          href={src.startsWith('/api/media/') ? `${src}?download=1` : src}
          download={downloadName}
          target={src.startsWith('http') ? '_blank' : undefined}
          rel={src.startsWith('http') ? 'noreferrer noopener' : undefined}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-6 py-3 text-sm font-bold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] transition-colors"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download 4K MP4
        </a>

        <button
          type="button"
          onClick={() => void handleCopyCaption()}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md border border-[#2c2c30] bg-[#111113] px-5 py-3 text-sm font-medium text-zinc-100 hover:border-[#C8FF00] hover:text-[#C8FF00] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#C8FF00]" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-[#C8FF00]" aria-hidden="true" />
              <span>Copy Viral Caption</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function OrderView({ orderId, onNavigate }: OrderViewProps) {
  const [order, setOrder] = useState<VideoOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [captionCopied, setCaptionCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchOrder = async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`);
        if (!res.ok) {
          if (active) {
            setError(res.status === 404 ? 'Order not found.' : 'Unable to load order.');
            setLoading(false);
          }
          return;
        }
        const data = (await res.json()) as { order: VideoOrder };
        if (active) {
          setOrder(data.order);
          setError(null);
          setLoading(false);
        }
      } catch {
        if (active) {
          setError('Network error while checking render progress.');
          setLoading(false);
        }
      }
    };

    void fetchOrder();
    const interval = window.setInterval(fetchOrder, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [orderId]);

  const handleQuickCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(VIRAL_CAPTION_TEXT);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = VIRAL_CAPTION_TEXT;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCaptionCopied(true);
    window.setTimeout(() => setCaptionCopied(false), 2500);
  };

  return (
    <main className="relative z-10 mx-auto max-w-[1100px] px-4 py-12 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Studio
      </button>

      {loading && (
        <div className="mt-8 rounded-2xl border border-[#222224] bg-[#111113] p-8 text-sm text-zinc-400">
          Loading order {orderId}...
        </div>
      )}

      {!loading && error && (
        <div className="mt-8 rounded-2xl border border-rose-500/30 bg-[#140c0f] p-8">
          <h1 className="font-display text-2xl font-bold text-white">{error}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Double check the order link or return to the studio to start a new clip swap.
          </p>
        </div>
      )}

      {!loading && order && (() => {
        const meta = getOrderStatusMeta(order.status);
        const watermarkRequired = order.watermarkRequired !== false;
        return (
          <div className="mt-6 space-y-6">
            <div className="flex flex-col gap-4 border-b border-[#222224] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-400">
                  <span className="text-zinc-100 tabular-nums">{order.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{order.presetName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{order.aspectRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatOrderTimestamp(order.createdAt)}</span>
                </div>
                <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-chrome sm:text-3xl">
                  {order.status === 'completed'
                    ? 'Your video is ready.'
                    : order.status === 'failed'
                    ? 'Render failed — credit refunded automatically.'
                    : order.status === 'queued_manual'
                    ? 'Your clip is in the priority GPU queue.'
                    : 'Rendering your NextWallStreet clip.'}
                </h1>
              </div>

              <span
                className={`shrink-0 font-mono text-xs font-semibold ${
                  meta.tone === 'emerald'
                    ? 'text-[#C8FF00]'
                    : meta.tone === 'amber'
                    ? 'text-amber-300'
                    : meta.tone === 'rose'
                    ? 'text-rose-400'
                    : 'text-sky-300'
                }`}
              >
                {meta.label}
              </span>
            </div>

            {order.status === 'queued_manual' && (
              <div className="rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/[0.06] p-5">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#C8FF00]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      High GPU Demand: Your 4K render is in our priority queue and will appear
                      right here automatically within 10–15 minutes.
                    </p>
                    <p className="mt-1 text-xs text-zinc-300">
                      Keep this tab open or bookmark this page — it checks for your finished
                      MP4 automatically every few seconds.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                {order.status === 'completed' && order.videoUrl ? (
                  <CustomVideoPlayer
                    src={order.videoUrl}
                    downloadName={`${order.id}-${order.presetId}.mp4`}
                    watermarkRequired={watermarkRequired}
                  />
                ) : (
                  <div className="rounded-2xl border border-[#222224] bg-[#111113] p-6 sm:p-8 space-y-6">
                    <h2 className="font-display text-lg font-bold text-white">
                      Multi-Stage V2V Pipeline
                    </h2>

                    <div className="space-y-4">
                      {RENDER_STAGES.map((stage) => {
                        const completed = order.stageIndex > stage.index;
                        const active = order.stageIndex === stage.index;
                        return (
                          <div
                            key={stage.title}
                            className={`flex items-start gap-4 rounded-xl border p-4 transition-colors ${
                              active
                                ? 'border-[#C8FF00]/60 bg-[#C8FF00]/[0.05]'
                                : completed
                                ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                                : 'border-[#222224] bg-[#0b0b0d]'
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs tabular-nums ${
                                completed
                                  ? 'border-[#C8FF00] bg-[#C8FF00] text-[#050505]'
                                  : active
                                  ? 'border-[#C8FF00] text-[#C8FF00]'
                                  : 'border-white/20 text-zinc-500'
                              }`}
                            >
                              {completed ? <Check className="h-3.5 w-3.5" /> : stage.index + 1}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-semibold text-zinc-100">
                                  {stage.title}
                                </h3>
                                <span className="font-mono text-[11px] text-zinc-400">
                                  {completed ? 'Done' : active ? 'Active' : 'Pending'}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-zinc-400">{stage.detail}</p>
                              {active && (
                                <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                                  <motion.div
                                    className="h-full w-1/2 rounded-full bg-[#C8FF00]"
                                    animate={{ x: ['-100%', '220%'] }}
                                    transition={{
                                      duration: 1.8,
                                      repeat: Infinity,
                                      ease: 'easeInOut',
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222224] pt-5">
                      <p className="max-w-md truncate text-xs text-zinc-400">
                        &ldquo;{VIRAL_CAPTION_TEXT}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleQuickCopyCaption()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#2c2c30] bg-[#0b0b0d] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#C8FF00] hover:text-[#C8FF00] cursor-pointer"
                      >
                        {captionCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
                            Copy Viral Caption
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Source Clip Card */}
              <div className="space-y-4">
                <div className="overflow-hidden rounded-2xl border border-[#222224] bg-[#111113]">
                  <div className="relative bg-black">
                    {order.originalVideoUrl ? (
                      <video
                        src={order.originalVideoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        preload="metadata"
                        className="aspect-[9/12] w-full object-cover bg-black"
                      />
                    ) : (
                      <img
                        src={order.originalImageUrl}
                        alt={`Uploaded source media for order ${order.id}`}
                        referrerPolicy="no-referrer"
                        className="aspect-[16/10] w-full object-cover"
                      />
                    )}
                    {watermarkRequired && (
                      <div
                        data-testid="watermark-preview-badge"
                        className="pointer-events-none absolute right-2 top-2 rounded border border-white/15 bg-black/70 px-2 py-0.5 font-mono text-[9px] text-zinc-200 backdrop-blur-sm"
                      >
                        Powered by NextWallStreet
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Source Media</span>
                      <span className="truncate font-mono text-zinc-200">
                        {order.originalFileName}
                      </span>
                    </div>
                    {order.toolLabel && (
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Tool</span>
                        <span className="font-mono text-zinc-200">{order.toolLabel}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Vehicle</span>
                      <span className="font-mono text-zinc-200">
                        {order.vehicleType === 'motorcycle' ? 'Bike' : 'Car or truck'}
                      </span>
                    </div>
                    {order.lookId && (
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Look</span>
                        <span className="font-mono capitalize text-zinc-200">
                          {order.lookId}
                        </span>
                      </div>
                    )}
                    {order.placeLabel && (
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Place</span>
                        <span className="truncate font-mono text-zinc-200">
                          {order.placeLabel}
                        </span>
                      </div>
                    )}
                    {typeof order.strength === 'number' && (
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">Strength</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {Math.round(order.strength * 100)}%
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Aspect Ratio</span>
                      <span className="font-mono text-zinc-200">{order.aspectRatio}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Export Branding</span>
                      <span
                        className={`font-mono ${
                          watermarkRequired ? 'text-amber-300' : 'text-[#C8FF00]'
                        }`}
                      >
                        {watermarkRequired ? 'NextWallStreet Badge' : 'Watermark-Free (Creator)'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </main>
  );
}
