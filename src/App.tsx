import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ArrowRight, Bike, Car, Film, Loader2, Lock } from 'lucide-react';
import { AdminStudio } from './components/AdminStudio';
import { HeroDualPhone } from './components/HeroDualPhone';
import { KineticBackground } from './components/KineticBackground';
import { LoopingVideo } from './components/LoopingVideo';
import { MadeWithShowcase } from './components/MadeWithShowcase';
import { OrderView } from './components/OrderView';
import { PresetCarousels } from './components/PresetCarousels';
import { PricingSection } from './components/PricingSection';
import { StudioDropzone, type UploadedClip } from './components/StudioDropzone';
import { ToolCardsRow } from './components/ToolCardsRow';
import { TopNav } from './components/TopNav';
import { WhopCheckoutModal } from './components/WhopCheckoutModal';
import { CAR_PRESETS } from './data/presets';
import type {
  AspectRatioOption,
  MotionPreset,
  PlanId,
  SessionInfo,
  ShowcaseItem,
  ToolCardItem,
  VehicleType,
  VideoOrder,
} from './types';

const SESSION_STORAGE_KEY = 'nws_user_session_id';

function readStoredSessionId(): string | null {
  try {
    const val = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredSessionId(sessionId: string): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readRoutePath(): string {
  return window.location.pathname || '/';
}

export default function App() {
  const [path, setPath] = useState<string>(readRoutePath);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('enthusiast');

  // Inline Video-to-Video Studio state
  const [selectedPresetId, setSelectedPresetId] = useState('gta-vinewood');
  const [vehicleType, setVehicleType] = useState<VehicleType>('car');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [uploadedClip, setUploadedClip] = useState<UploadedClip | null>(null);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'locked'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [myOrders, setMyOrders] = useState<VideoOrder[]>([]);

  // Synchronous double-click lock & idempotency key for credit-safe generation
  const isSubmittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToId = useCallback(
    (id: string) => {
      if (path !== '/') {
        navigate('/');
        window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }, 90);
        return;
      }
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    },
    [navigate, path]
  );

  useEffect(() => {
    const onPop = () => setPath(readRoutePath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const fetchMyOrders = useCallback(async (sessionId: string) => {
    try {
      const res = await fetch('/api/my-orders', {
        headers: { 'X-Session-Id': sessionId },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: VideoOrder[] };
      setMyOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      // Non-blocking order history refresh
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<number> => {
    try {
      const headers: Record<string, string> = {};
      const activeSessionId =
        session?.userSessionId || session?.sessionId || readStoredSessionId();
      if (activeSessionId) {
        headers['X-Session-Id'] = activeSessionId;
      }
      const res = await fetch('/api/session', { headers });
      if (!res.ok) return 0;
      const data = (await res.json()) as SessionInfo;
      const persistedId = data.userSessionId || data.sessionId;
      if (persistedId) {
        writeStoredSessionId(persistedId);
        void fetchMyOrders(persistedId);
      }
      setSession(data);
      return data.credits;
    } catch {
      return 0;
    }
  }, [fetchMyOrders, session?.sessionId, session?.userSessionId]);

  const handleBindEmail = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        const activeSessionId =
          session?.userSessionId || session?.sessionId || readStoredSessionId();
        if (activeSessionId) {
          headers['X-Session-Id'] = activeSessionId;
        }
        const res = await fetch('/api/session/bind-email', {
          method: 'POST',
          headers,
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not save email.' };
        }
        const updated = data as SessionInfo;
        const persistedId = updated.userSessionId || updated.sessionId;
        if (persistedId) {
          writeStoredSessionId(persistedId);
          void fetchMyOrders(persistedId);
        }
        setSession(updated);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving email.' };
      }
    },
    [fetchMyOrders, session?.sessionId, session?.userSessionId]
  );

  useEffect(() => {
    void refreshSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileSelected = async (file: File) => {
    setUploadError(null);
    setGenerateError(null);
    idempotencyKeyRef.current = null;
    const localPreviewUrl = URL.createObjectURL(file);
    setUploadedClip({ url: localPreviewUrl, fileName: file.name, localPreviewUrl });
    setScanState('scanning');

    const scanTimer = new Promise((resolve) => window.setTimeout(resolve, 1500));
    const uploadPromise = (async () => {
      const formData = new FormData();
      formData.append('clip', file);
      const res = await fetch('/api/upload-clip', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not upload video clip.');
      }
      return (await res.json()) as { url: string; fileName: string };
    })();

    try {
      const [uploaded] = await Promise.all([uploadPromise, scanTimer]);
      setUploadedClip({
        url: uploaded.url,
        fileName: uploaded.fileName,
        localPreviewUrl,
      });
      setScanState('locked');
    } catch (err) {
      setScanState('idle');
      setUploadedClip(null);
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleClearClip = () => {
    if (uploadedClip?.localPreviewUrl) {
      URL.revokeObjectURL(uploadedClip.localPreviewUrl);
    }
    idempotencyKeyRef.current = null;
    setUploadedClip(null);
    setScanState('idle');
    setUploadError(null);
    setGenerateError(null);
  };

  const handleGenerate = async () => {
    if (isSubmittingRef.current || generating) return;
    setGenerateError(null);

    // STRICT NO-FREE-TRIAL PAYWALL: zero credits immediately triggers Whop Embedded Checkout
    if (!session || session.credits < 1) {
      setSelectedPlan('enthusiast');
      setCheckoutOpen(true);
      return;
    }

    if (!uploadedClip || scanState !== 'locked') {
      setGenerateError(
        'Upload a raw .mp4/.mov/.webm clip and wait for geometry lock to finish first.'
      );
      return;
    }

    isSubmittingRef.current = true;
    setGenerating(true);

    if (!idempotencyKeyRef.current) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      idempotencyKeyRef.current = `nws_idem_${rand}`;
    }

    try {
      const activeSessionId = session.userSessionId || session.sessionId;
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'NextWallStreet',
          'X-Session-Id': activeSessionId,
          'X-Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          presetId: selectedPresetId,
          aspectRatio,
          vehicleType,
          videoUrl: uploadedClip.url,
          fileName: uploadedClip.fileName,
        }),
      });
      const data = await res.json();
      if (res.status === 402 || data.paywallRequired) {
        idempotencyKeyRef.current = null;
        setCheckoutOpen(true);
        return;
      }
      if (!res.ok) {
        idempotencyKeyRef.current = null;
        setGenerateError(data.error || 'Could not start clip swap render.');
        return;
      }
      idempotencyKeyRef.current = null;
      setSession((prev) =>
        prev ? { ...prev, credits: Number(data.credits ?? prev.credits) } : prev
      );
      if (data.order) {
        setMyOrders((prev) => [
          data.order as VideoOrder,
          ...prev.filter((o) => o.id !== data.order.id),
        ]);
      }
      navigate(`/order/${data.order.id}`);
    } catch {
      setGenerateError('Network error starting render. Please try again.');
    } finally {
      isSubmittingRef.current = false;
      setGenerating(false);
    }
  };

  const handleOpenPlan = (planId: PlanId) => {
    setSelectedPlan(planId);
    setCheckoutOpen(true);
  };

  const handleOpenTool = (tool: ToolCardItem) => {
    idempotencyKeyRef.current = null;
    setSelectedPresetId(tool.defaultPresetId);
    setVehicleType(tool.defaultVehicle);
    scrollToId('studio');
  };

  const handleMakeThis = (item: ShowcaseItem) => {
    idempotencyKeyRef.current = null;
    setSelectedPresetId(item.presetId);
    setVehicleType(item.vehicleType);
    scrollToId('studio');
  };

  const handleSelectPresetCard = (preset: MotionPreset) => {
    idempotencyKeyRef.current = null;
    setSelectedPresetId(preset.id);
    if (preset.vehicleFocus === 'motorcycle') {
      setVehicleType('motorcycle');
    } else if (preset.vehicleFocus === 'car') {
      setVehicleType('car');
    }
    scrollToId('studio');
  };

  const selectedPreset =
    CAR_PRESETS.find((p) => p.id === selectedPresetId) || CAR_PRESETS[0];
  const hasCredits = Boolean(session && session.credits >= 1);

  const orderRouteMatch = path.match(/^\/order\/([a-zA-Z0-9_-]+)$/);
  const isAdminRoute = path === '/admin' || path === '/studio';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#050505] text-[#f5f5f7]">
        <KineticBackground />

        <TopNav
          credits={session?.credits ?? 0}
          activePath={path}
          onNavigate={navigate}
          onOpenLogin={() => handleOpenPlan('enthusiast')}
          onOpenSignUp={() => handleOpenPlan('enthusiast')}
        />

        {isAdminRoute ? (
          <AdminStudio onNavigate={navigate} />
        ) : orderRouteMatch ? (
          <OrderView orderId={orderRouteMatch[1]} onNavigate={navigate} />
        ) : (
          <main className="relative z-10">
            {/* 1. RideFX Hero Section with Dual Vertical Phone Video Mockups */}
            <HeroDualPhone
              onUploadClick={() => scrollToId('studio')}
              onSeeExamples={() => scrollToId('showcase')}
            />

            {/* 2. Tool Cards Row (4 Vertical Looping Video Cards) */}
            <ToolCardsRow onOpenTool={handleOpenTool} />

            {/* 3. Made With NextWallStreet 3-Column Interactive Showcase */}
            <MadeWithShowcase onMakeThis={handleMakeThis} />

            {/* 4. Streamlined Inline Video-to-Video Studio Panel */}
            <section
              id="studio"
              className="mx-auto max-w-[1400px] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24"
            >
              <div className="rounded-3xl border border-[#222224] bg-[#0e0e11] p-6 sm:p-8 lg:p-10">
                <div className="mb-8 flex flex-col justify-between gap-3 border-b border-[#222224] pb-6 sm:flex-row sm:items-end">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-[#C8FF00]">
                      Video-to-Video Clip Swap Editor
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-chrome sm:text-3xl">
                      UPLOAD YOUR CLIP &amp; LOCK YOUR RIDE
                    </h2>
                  </div>
                  <p className="max-w-sm text-xs leading-relaxed text-zinc-400">
                    Supports raw handheld .mp4 / .mov / .webm (4–10s, max 50MB). Rendering
                    requires an active credit plan.
                  </p>
                </div>

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                  {/* Left: Uploader + Vehicle & Ratio Controls + Paywalled CTA */}
                  <div className="space-y-6 lg:col-span-7">
                    <StudioDropzone
                      clip={uploadedClip}
                      scanState={scanState}
                      onFileSelected={(file) => void handleFileSelected(file)}
                      onClear={handleClearClip}
                      errorMessage={uploadError}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {/* Vehicle Type Lock Selector */}
                      <div className="space-y-2 rounded-xl border border-[#222224] bg-[#09090b] p-4">
                        <p className="text-xs font-semibold text-zinc-100">
                          2. Vehicle geometry lock
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setVehicleType('car')}
                            aria-pressed={vehicleType === 'car'}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              vehicleType === 'car'
                                ? 'border-[#C8FF00] bg-[#C8FF00]/12 text-[#C8FF00]'
                                : 'border-[#222224] bg-[#111113] text-zinc-400 hover:text-zinc-100'
                            }`}
                          >
                            <Car className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Car / Cabrio</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setVehicleType('motorcycle')}
                            aria-pressed={vehicleType === 'motorcycle'}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              vehicleType === 'motorcycle'
                                ? 'border-[#C8FF00] bg-[#C8FF00]/12 text-[#C8FF00]'
                                : 'border-[#222224] bg-[#111113] text-zinc-400 hover:text-zinc-100'
                            }`}
                          >
                            <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Harley / Bike</span>
                          </button>
                        </div>
                      </div>

                      {/* Export Framing Selector */}
                      <div className="space-y-2 rounded-xl border border-[#222224] bg-[#09090b] p-4">
                        <p className="text-xs font-semibold text-zinc-100">
                          3. Export framing
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(['9:16', '16:9'] as const).map((ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => setAspectRatio(ratio)}
                              aria-pressed={aspectRatio === ratio}
                              className={`rounded-md border px-3 py-2 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                                aspectRatio === ratio
                                  ? 'border-[#C8FF00] bg-[#C8FF00]/12 text-[#C8FF00]'
                                  : 'border-[#222224] bg-[#111113] text-zinc-400 hover:text-zinc-100'
                              }`}
                            >
                              {ratio === '9:16' ? '9:16 Reels' : '16:9 Wide'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Scene selector quick dropdown */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <label htmlFor="preset-select" className="text-xs font-semibold text-zinc-200">
                        4. Target universe ({CAR_PRESETS.length} presets)
                      </label>
                      <select
                        id="preset-select"
                        value={selectedPresetId}
                        onChange={(e) => {
                          idempotencyKeyRef.current = null;
                          setSelectedPresetId(e.target.value);
                        }}
                        className="w-full rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-2 text-xs text-zinc-100 focus:border-[#C8FF00] focus:outline-none sm:w-80"
                      >
                        {CAR_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {generateError && (
                      <p role="alert" className="text-xs font-medium text-rose-400">
                        {generateError}
                      </p>
                    )}

                    {/* Whop Paywall Gate inside Studio Editor */}
                    {!hasCredits && (
                      <div className="rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/[0.05] p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#C8FF00]">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Whop Paywall · Credits Required</span>
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                              Previewing scenes is free. Activate a Whop credit plan to unlock 4K video rendering.
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPlan('enthusiast')}
                              className="rounded-md bg-[#C8FF00] px-3 py-2 text-[11px] font-extrabold text-[#050505] hover:bg-[#d8ff40] transition-colors cursor-pointer"
                            >
                              $19/mo · 5 Credits
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPlan('pro')}
                              className="rounded-md border border-white/20 bg-[#111113] px-3 py-2 text-[11px] font-semibold text-white hover:border-[#C8FF00] hover:text-[#C8FF00] transition-colors cursor-pointer"
                            >
                              $69/mo · 25 Credits
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleGenerate()}
                      disabled={generating || scanState === 'scanning'}
                      aria-busy={generating}
                      className="flex w-full items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-6 py-4 text-sm font-extrabold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] disabled:cursor-not-allowed disabled:opacity-65 transition-colors cursor-pointer"
                    >
                      {generating ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : !hasCredits ? (
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Film className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {generating
                          ? 'Starting 4K Clip Swap...'
                          : !hasCredits
                          ? 'Unlock with Whop to Generate (1 Credit)'
                          : 'Generate 4K Video (1 Credit)'}
                      </span>
                      {!generating && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    </button>

                    {/* Persistent Recent Orders Strip */}
                    {myOrders.length > 0 && (
                      <div className="border-t border-[#222224] pt-4">
                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                          <span>Your Recent Renders ({myOrders.length})</span>
                          {session?.customerEmail && <span>{session.customerEmail}</span>}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {myOrders.slice(0, 5).map((ord) => (
                            <button
                              key={ord.id}
                              type="button"
                              onClick={() => navigate(`/order/${ord.id}`)}
                              className="inline-flex items-center gap-2 rounded-md border border-[#222224] bg-[#050505] px-3 py-1.5 text-xs text-zinc-200 hover:border-[#C8FF00] hover:text-[#C8FF00] transition-colors cursor-pointer"
                            >
                              <span className="font-mono font-semibold">{ord.id}</span>
                              <span className="text-zinc-600">·</span>
                              <span className="max-w-[150px] truncate">{ord.presetName}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Selected Universe Live Looping <video> Preview */}
                  <div className="lg:col-span-5">
                    <div className="overflow-hidden rounded-2xl border border-[#222224] bg-[#09090b]">
                      <div className="relative aspect-[9/12] max-h-[460px] w-full overflow-hidden bg-black">
                        <LoopingVideo
                          src={selectedPreset.videoUrl}
                          fallbackSrc={selectedPreset.fallbackVideoUrl}
                          fallbackFilterClass={selectedPreset.fallbackFilterClass}
                          ariaLabel={`Selected preset preview: ${selectedPreset.title}`}
                          className="h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                        {selectedPreset.badge && (
                          <span className="pointer-events-none absolute left-4 top-4 rounded-md bg-[#C8FF00] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#050505]">
                            {selectedPreset.badge}
                          </span>
                        )}
                        {!hasCredits && (
                          <button
                            type="button"
                            onClick={() => handleOpenPlan('enthusiast')}
                            className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/40 bg-black/75 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C8FF00] backdrop-blur-md hover:bg-black/90 transition-colors cursor-pointer"
                          >
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Whop Paywall</span>
                          </button>
                        )}
                        <div className="pointer-events-none absolute inset-x-4 bottom-4">
                          <p className="font-mono text-[11px] text-[#C8FF00]">
                            Active Universe · {selectedPreset.category}
                          </p>
                          <h3 className="mt-0.5 font-display text-base font-bold text-white">
                            {selectedPreset.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                            {selectedPreset.tagline}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 5. Places to ride & Light and weather Carousels */}
            <PresetCarousels
              selectedPresetId={selectedPresetId}
              onSelectPreset={handleSelectPresetCard}
            />

            {/* 6. 3-Step Guide, 2 Plans, Credit Table, FAQ Accordion & Bottom CTA */}
            <PricingSection
              onSelectPlan={handleOpenPlan}
              onStartCreating={() => scrollToId('studio')}
            />
          </main>
        )}

        {/* 4-Column RideFX Footer (Strictly NO Admin link) */}
        <footer className="relative z-10 border-t border-[#222224] bg-[#050505]">
          <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-8 px-4 py-14 text-xs sm:px-6 md:grid-cols-4 lg:px-8">
            <div className="col-span-2 md:col-span-1">
              <span className="font-display text-sm font-extrabold tracking-tight text-chrome">
                NEXTWALLSTREET
              </span>
              <p className="mt-3 max-w-xs leading-relaxed text-zinc-500">
                Video-to-video clip swap studio built for car enthusiasts, Harley-Davidson
                riders, and dealerships across the US, UK, and Australia.
              </p>
            </div>

            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Studio
              </h4>
              <ul className="mt-3 space-y-2.5 text-zinc-500">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('studio')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Upload Clip
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('showcase')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Showcase
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('scenes')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Places &amp; Weather
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Scenes
              </h4>
              <ul className="mt-3 space-y-2.5 text-zinc-500">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('places-to-ride')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Places to Ride
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('light-and-weather')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Light &amp; Weather
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPresetId('harley-route66');
                      setVehicleType('motorcycle');
                      scrollToId('studio');
                    }}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Harley Route 66
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                Plans &amp; Billing
              </h4>
              <ul className="mt-3 space-y-2.5 text-zinc-500">
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenPlan('enthusiast')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Enthusiast · $19/mo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenPlan('pro')}
                    className="hover:text-[#C8FF00] transition-colors cursor-pointer"
                  >
                    Pro Dealer · $69/mo
                  </button>
                </li>
                <li>
                  <span className="text-zinc-600">USD Billing · Cancel Anytime</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[#18181b]">
            <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-2 px-4 py-5 text-[11px] text-zinc-600 sm:flex-row sm:items-center sm:px-6 lg:px-8">
              <span>© 2026 NextWallStreet.com. All rights reserved.</span>
              <span>US · UK · AU Automotive &amp; Motorcycle Video Studio</span>
            </div>
          </div>
        </footer>

        <WhopCheckoutModal
          isOpen={checkoutOpen}
          selectedPlan={selectedPlan}
          onSelectPlan={setSelectedPlan}
          session={session}
          onClose={() => setCheckoutOpen(false)}
          onSessionRefresh={refreshSession}
          onBindEmail={handleBindEmail}
        />
      </div>
    </MotionConfig>
  );
}
