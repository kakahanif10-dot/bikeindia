import { useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Film, Upload, X } from 'lucide-react';
import { validateClipFile } from '../utils/studio';

export interface UploadedClip {
  url: string;
  fileName: string;
  localPreviewUrl?: string;
  durationSec?: number;
  originalDurationSec?: number;
  trimmedTo10s?: boolean;
  width?: number;
  height?: number;
  normalized?: boolean;
  storageProvider?: string;
  isPublicHttps?: boolean;
}

interface StudioDropzoneProps {
  clip: UploadedClip | null;
  scanState: 'idle' | 'scanning' | 'locked';
  uploadProgress?: number | null;
  onFileSelected: (file: File) => void;
  onClear: () => void;
  errorMessage?: string | null;
}

export function StudioDropzone({
  clip,
  scanState,
  uploadProgress = null,
  onFileSelected,
  onClear,
  errorMessage,
}: StudioDropzoneProps) {
  const emptyInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setLocalValidationError(null);
    const check = validateClipFile(file);
    if (!check.valid) {
      setLocalValidationError(check.error);
      return;
    }
    onFileSelected(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const target = e.currentTarget;
    const file = target.files?.[0];
    // Reset value asynchronously so browsers never lose the File reference while allowing re-selection
    window.setTimeout(() => {
      try {
        target.value = '';
      } catch {
        // Ignore reset errors on unmounted input
      }
    }, 0);
    handleFile(file);
  };

  const displaySrc = clip?.localPreviewUrl || clip?.url || null;
  const shownError = localValidationError || errorMessage;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-100">1. Upload your clip</span>
        <span className="font-mono text-[11px] text-zinc-400">
          MP4 / MOV / WebM · max 10s (auto-trim) · Max 50MB
        </span>
      </div>

      {!clip ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`relative flex min-h-[176px] flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed px-5 py-7 text-center transition-colors focus-within:ring-2 focus-within:ring-[#C8FF00] ${
            dragging
              ? 'border-[#C8FF00] bg-[#C8FF00]/[0.08]'
              : 'border-[#333338] bg-[#0b0b0d] hover:border-[#C8FF00]/75'
          }`}
        >
          {/* Full-area native file input ensures single trusted click/tap works across desktop, mobile & iframes */}
          <input
            ref={emptyInputRef}
            id="clip-upload-input"
            type="file"
            accept="video/*,.mp4,.mov,.webm,.m4v"
            aria-label="Upload your video clip"
            onChange={handleInputChange}
            className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
          />

          <div className="pointer-events-none relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#2a2a2e] bg-[#141417] text-[#C8FF00]">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="pointer-events-none relative z-10 mt-3 text-sm font-semibold text-zinc-100">
            Drop a phone video of your bike or vehicle
          </p>
          <p className="pointer-events-none relative z-10 mt-1 text-xs text-zinc-400">
            Tap to browse or drag .mp4 / .mov / .webm (auto-trims first 10s, max 50MB)
          </p>
          <span className="pointer-events-none relative z-10 mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#C8FF00]/50 bg-[#C8FF00]/12 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8FF00]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Choose Video File</span>
          </span>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-[#2c2c30] bg-black">
          <div className="relative aspect-video w-full overflow-hidden bg-black">
            {displaySrc ? (
              <video
                key={displaySrc}
                src={displaySrc}
                preload="auto"
                controls
                loop
                muted
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0a0a0c] px-4 text-center">
                <Film className="h-7 w-7 text-[#C8FF00]/80" aria-hidden="true" />
                <p className="max-w-full truncate font-mono text-xs text-zinc-300">
                  {clip.fileName}
                </p>
              </div>
            )}

            {/* Lightweight upload progress overlay (non-blocking) */}
            {scanState === 'scanning' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-3 pt-6">
                <div className="flex items-center justify-between font-mono text-[11px] text-[#C8FF00]">
                  <span>
                    {typeof uploadProgress === 'number' && uploadProgress >= 99
                      ? 'Processing clip...'
                      : 'Uploading clip...'}
                  </span>
                  <span className="tabular-nums">
                    {typeof uploadProgress === 'number' ? `${uploadProgress}%` : '...'}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#C8FF00] transition-[width] duration-150 ease-out"
                    style={{
                      width: `${typeof uploadProgress === 'number' ? Math.max(4, uploadProgress) : 25}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {scanState === 'locked' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/60 bg-black/85 px-2.5 py-1 font-mono text-[11px] font-medium text-[#C8FF00]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clip locked &amp; ready</span>
              </motion.div>
            )}

            <button
              type="button"
              onClick={onClear}
              aria-label="Remove uploaded clip"
              className="absolute right-2.5 top-2.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/80 text-zinc-200 transition-colors hover:border-rose-400 hover:text-rose-300 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#222224] bg-[#0d0d10] px-3.5 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-zinc-200">
                <Film className="h-3.5 w-3.5 shrink-0 text-[#C8FF00]" aria-hidden="true" />
                <span className="truncate font-mono">{clip.fileName}</span>
              </span>
              {clip.width && clip.height && clip.durationSec ? (
                <span className="hidden shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums sm:inline">
                  {clip.width}×{clip.height} · {clip.durationSec.toFixed(1)}s
                  {clip.trimmedTo10s ? ' · Trimmed 10s' : clip.normalized ? ' · H.264' : ''}
                </span>
              ) : null}
            </div>
            <div className="relative inline-flex shrink-0 items-center overflow-hidden">
              <span className="font-medium text-[#C8FF00] hover:underline">Swap clip</span>
              <input
                type="file"
                accept="video/*,.mp4,.mov,.webm,.m4v"
                aria-label="Swap uploaded video clip"
                onChange={handleInputChange}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          </div>
        </div>
      )}

      {shownError && (
        <p role="alert" className="text-xs font-medium text-rose-400">
          {shownError}
        </p>
      )}
    </div>
  );
}
