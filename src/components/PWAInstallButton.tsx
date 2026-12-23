import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
}

export function PWAInstallButton({ className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Install NextWallStreet App"
        aria-label="Install App"
        className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[#2a2a2e] bg-[#111113] px-2 py-1.5 text-[11px] font-semibold text-zinc-200 transition-colors hover:border-[#C8FF00]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:py-2 ${className}`}
      >
        <Download className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
        <span className="text-[10px] sm:hidden">App</span>
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
          >
            <div
              onClick={() => setShowGuide(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[#26262a] bg-[#0b0b0d] p-5 text-zinc-100 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#141417]">
                    <Smartphone className="h-5 w-5 text-[#C8FF00]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="pwa-install-title" className="text-sm font-bold text-white">
                      Install NextWallStreet
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Open like a native app from your home screen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="rounded-md border border-[#2a2a2e] p-1 text-zinc-400 hover:border-white/40 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {isIOS ? (
                <ol className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-300">
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      1
                    </span>
                    <span className="flex-1">
                      Tap the <strong className="text-white">Share</strong> button{' '}
                      <Share className="inline h-3.5 w-3.5 align-text-bottom text-[#C8FF00]" aria-hidden="true" />{' '}
                      at the bottom of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      2
                    </span>
                    <span className="flex-1">
                      Scroll down and tap <strong className="text-white">Add to Home Screen</strong>{' '}
                      <PlusSquare className="inline h-3.5 w-3.5 align-text-bottom text-[#C8FF00]" aria-hidden="true" />.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      3
                    </span>
                    <span className="flex-1">
                      Tap <strong className="text-white">Add</strong> to save the shortcut on your iPhone.
                    </span>
                  </li>
                </ol>
              ) : isAndroid ? (
                <ol className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-300">
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      1
                    </span>
                    <span className="flex-1">
                      Tap the browser menu{' '}
                      <MoreVertical className="inline h-3.5 w-3.5 align-text-bottom text-[#C8FF00]" aria-hidden="true" />{' '}
                      in the top-right corner of Chrome.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      2
                    </span>
                    <span className="flex-1">
                      Select <strong className="text-white">Install app</strong> or{' '}
                      <strong className="text-white">Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-lg border border-[#1f1f24] bg-[#111113] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C8FF00]/15 font-mono text-[10px] font-bold text-[#C8FF00]">
                      3
                    </span>
                    <span className="flex-1">
                      Confirm <strong className="text-white">Install</strong> — NextWS opens full screen like an app.
                    </span>
                  </li>
                </ol>
              ) : (
                <p className="mt-4 rounded-lg border border-[#1f1f24] bg-[#111113] p-3 text-xs leading-relaxed text-zinc-300">
                  Open this site in <strong className="text-white">Chrome</strong> or{' '}
                  <strong className="text-white">Edge</strong> and click the install icon in the address bar, or open on your phone to add the app shortcut to your home screen.
                </p>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="btn-lime-glow mt-4 w-full rounded-lg py-2.5 text-xs font-extrabold uppercase tracking-[0.06em] text-[#050505] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
