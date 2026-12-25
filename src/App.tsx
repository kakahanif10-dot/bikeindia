import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Bike, Car, CheckCircle2, Download, Film, ImagePlus, Loader2, Lock, X, Zap } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  isCloudinaryConfigured,
  uploadVideoToCloudinary,
} from '../lib/cloudinary';
import {
  auth,
  db,
  isFirebaseConfigured,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  appendVideoHistoryEntry,
  ensureUserProfile,
  fetchUserCredits,
  type VideoHistoryEntry,
} from '../lib/userStore';
import { VIDEO_CREDIT_COST } from '../lib/credits';
import {
  PLAN_ID_TO_WHOP_KEY,
  WHOP_PRODUCTS,
  type WhopProductKey,
} from '../lib/whop';
import { AdminStudio } from './components/AdminStudio';
import {
  AuthModal,
  clearLocalAccount,
  readLocalAccount,
  writeLocalAccount,
  type LocalUserProfile,
} from './components/AuthModal';
import { ChromeText } from './components/ChromeText';
import { HeroDualPhone } from './components/HeroDualPhone';
import { KineticBackground } from './components/KineticBackground';
import { LoopingVideo, acquireModalPause } from './components/LoopingVideo';
import { MadeWithShowcase } from './components/MadeWithShowcase';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileToolsPage } from './components/MobileToolsPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrderView } from './components/OrderView';
import {
  PresetCarousels,
  type CarouselRecipeSelection,
} from './components/PresetCarousels';
import { PricingSection } from './components/PricingSection';
import { StudioDropzone, type UploadedClip } from './components/StudioDropzone';
import { ToolCardsRow } from './components/ToolCardsRow';
import { TopNav } from './components/TopNav';
import { WhopCheckoutModal } from './components/WhopCheckoutModal';
import {
  OVERLOOK_LOOK_IDS,
  OVERLOOK_LOOK_PROMPTS,
  RIDEFX_RECIPES,
  TOOL_TO_RECIPE_ID,
  buildRideFxPrompt,
  getRideFxRecipe,
  type OverlookLookId,
} from './data/ridefxRecipes';
import type {
  AspectRatioOption,
  PlanId,
  SessionInfo,
  ShowcaseItem,
  ToolCardItem,
  VehicleType,
  VideoOrder,
} from './types';

interface ReferencePhotoState {
  url: string;
  fileName: string;
  previewUrl: string;
}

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
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [localAccount, setLocalAccount] = useState<LocalUserProfile | null>(() => readLocalAccount());
  const [videoHistory, setVideoHistory] = useState<VideoHistoryEntry[]>([]);
  const [firestoreCredits, setFirestoreCredits] = useState<number | null>(null);
  const [paymentToast, setPaymentToast] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('enthusiast');
  const [selectedProductKey, setSelectedProductKey] = useState<WhopProductKey>('rider');
  const [prewarmedProducts, setPrewarmedProducts] = useState<WhopProductKey[]>([]);

  // Editor modal state — strictly driven by the 7 Made with RideFX recipes
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('sunset-beach-wheelie');
  const [selectedLookId, setSelectedLookId] = useState<OverlookLookId>('sunset');
  const [strength, setStrength] = useState<number>(0.78);
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const [referencePhoto, setReferencePhoto] = useState<ReferencePhotoState | null>(null);
  const [referenceUploading, setReferenceUploading] = useState(false);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [uploadedClip, setUploadedClip] = useState<UploadedClip | null>(null);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'locked'>('idle');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [trimNotice, setTrimNotice] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [renderStatus, setRenderStatus] = useState<'idle' | 'rendering' | 'completed' | 'failed'>('idle');
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedOrderId, setRenderedOrderId] = useState<string | null>(null);
  const [renderElapsedSec, setRenderElapsedSec] = useState(0);
  const [myOrders, setMyOrders] = useState<VideoOrder[]>([]);

  // Synchronous double-click lock & idempotency key for credit-safe generation
  const isSubmittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const elapsedIntervalRef = useRef<number | null>(null);
  const pendingPaymentRefreshRef = useRef(false);
  const previousCreditsRef = useRef<number | null>(null);
  const checkoutOpenRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const uploadProgressStateRef = useRef<{ last: number; at: number }>({ last: -1, at: 0 });

  const publishUploadProgress = useCallback((percent: number) => {
    const state = uploadProgressStateRef.current;
    const now = performance.now();
    if (percent === state.last) return;
    if (percent >= 100 || state.last < 0 || now - state.at >= 120) {
      state.last = percent;
      state.at = now;
      setUploadProgress(percent);
    }
  }, []);

  useEffect(() => {
    checkoutOpenRef.current = checkoutOpen;
  }, [checkoutOpen]);

  const showPaymentToast = useCallback((message: string, durationMs = 7000) => {
    setPaymentToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPaymentToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const stopRenderPolling = useCallback(() => {
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (elapsedIntervalRef.current !== null) {
      window.clearInterval(elapsedIntervalRef.current);
      elapsedIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopRenderPolling();
  }, [stopRenderPolling]);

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

  useEffect(() => {
    if (!editorOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const releaseVideos = acquireModalPause();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditorOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      releaseVideos();
    };
  }, [editorOpen]);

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

  // Detect ?payment=success after returning from Whop checkout
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') !== 'success') return;

    // If Whop redirected inside our popup iframe, notify parent window to close modal & refresh balance
    try {
      if (window.self !== window.top) {
        window.parent.postMessage({ type: 'WHOP_PAYMENT_SUCCESS' }, window.location.origin);
      }
    } catch {
      // Cross-origin frame access guard
    }

    pendingPaymentRefreshRef.current = true;
    showPaymentToast('Payment successful! Your credits are being refreshed from your account.');

    params.delete('payment');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    void refreshSession();

    const activeUid = isFirebaseConfigured ? auth?.currentUser?.uid : null;
    if (activeUid) {
      pendingPaymentRefreshRef.current = false;
      void fetchUserCredits(activeUid)
        .then((latest) => {
          if (latest !== null) {
            setFirestoreCredits(latest);
          }
        })
        .catch(() => {
          // Non-blocking credit refresh
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Firebase Auth session & Firestore users/{uid} profile when configured
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        clearLocalAccount();
        setLocalAccount(null);
        setVideoHistory([]);
        setFirestoreCredits(null);
        return;
      }

      try {
        const fsProfile = await ensureUserProfile(fbUser);
        const synced: LocalUserProfile = {
          uid: fsProfile.uid,
          name: fsProfile.name,
          email: fsProfile.email,
          avatarId: fsProfile.avatarId,
          signedInAt: fsProfile.createdAt,
        };
        writeLocalAccount(synced);
        setLocalAccount(synced);
        setVideoHistory(fsProfile.videoHistory);
        setFirestoreCredits(fsProfile.credits);
        if (pendingPaymentRefreshRef.current) {
          pendingPaymentRefreshRef.current = false;
          const latest = await fetchUserCredits(fbUser.uid).catch(() => null);
          if (latest !== null) {
            setFirestoreCredits(latest);
          }
        }
        if (fsProfile.email && fsProfile.email.includes('@')) {
          void handleBindEmail(fsProfile.email);
        }
      } catch (err) {
        console.error('Failed to sync Firebase user profile:', err);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time Firestore listener: auto-closes Whop popup modal & updates credits immediately on payment success
  useEffect(() => {
    const uid = localAccount?.uid;
    if (!isFirebaseConfigured || !db || !uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
      previousCreditsRef.current = null;
      return;
    }

    const userRef = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const rawCredits = data?.credits;
        const nextCredits =
          typeof rawCredits === 'number' && Number.isFinite(rawCredits) && rawCredits >= 0
            ? Math.floor(rawCredits)
            : 0;

        const prevCredits = previousCreditsRef.current;
        previousCreditsRef.current = nextCredits;
        setFirestoreCredits(nextCredits);

        if (prevCredits !== null && nextCredits > prevCredits) {
          const added = nextCredits - prevCredits;
          if (checkoutOpenRef.current) {
            setCheckoutOpen(false);
          }
          showPaymentToast(
            `Payment successful! +${added} credits added to your account (Balance: ${nextCredits}).`
          );
          void refreshSession();
        }
      },
      (err) => {
        console.warn('Firestore real-time credits listener notice:', err?.message || err);
      }
    );

    return () => unsubscribe();
  }, [localAccount?.uid, refreshSession, showPaymentToast]);

  const recordVideoHistory = useCallback(
    (orderId: string, videoUrl: string) => {
      const uid = localAccount?.uid;
      if (!isFirebaseConfigured || !uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
        return;
      }
      const matched = getRideFxRecipe(selectedRecipeId) || RIDEFX_RECIPES[0];
      void appendVideoHistoryEntry(uid, {
        orderId,
        videoUrl,
        presetId: matched.id,
        title: matched.title,
        createdAt: new Date().toISOString(),
      })
        .then((nextList) => {
          if (nextList.length > 0) {
            setVideoHistory(nextList);
          }
        })
        .catch(() => {
          // Non-blocking history sync
        });
    },
    [localAccount?.uid, selectedRecipeId]
  );

  const probeClientVideoMetadata = (
    file: File
  ): Promise<{ durationSec: number; width?: number; height?: number }> =>
    new Promise((resolve) => {
      const probeUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      let settled = false;
      const cleanup = () => {
        window.clearTimeout(timer);
        video.onloadedmetadata = null;
        video.onerror = null;
        try {
          video.pause();
          video.removeAttribute('src');
          video.load();
        } catch {
          // Ignore cleanup errors on detached element
        }
        URL.revokeObjectURL(probeUrl);
      };
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          resolve({ durationSec: 0 });
        }
      }, 3000);
      video.onloadedmetadata = () => {
        if (settled) return;
        settled = true;
        const dur = Number.isFinite(video.duration) ? video.duration : 0;
        const width = video.videoWidth > 0 ? video.videoWidth : undefined;
        const height = video.videoHeight > 0 ? video.videoHeight : undefined;
        cleanup();
        resolve({ durationSec: dur, width, height });
      };
      video.onerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ durationSec: 0 });
      };
      video.src = probeUrl;
    });

  const uploadToServerWithProgress = (
    file: File,
    signal: AbortSignal,
    onProgress: (percent: number) => void
  ): Promise<{
    url: string;
    videoUrl?: string;
    fileName: string;
    durationSec?: number;
    originalDurationSec?: number;
    trimmedTo10s?: boolean;
    width?: number;
    height?: number;
    normalized?: boolean;
    storageProvider?: string;
    isPublicHttps?: boolean;
  }> =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('clip', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload', true);
      xhr.timeout = 60_000;
      xhr.setRequestHeader('X-Requested-With', 'NextWallStreet');

      const onAbort = () => {
        xhr.abort();
        reject(new Error('Upload canceled.'));
      };
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
      const cleanup = () => signal.removeEventListener('abort', onAbort);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.min(99, Math.max(0, Math.round((event.loaded / event.total) * 100))));
        }
      };

      xhr.onload = () => {
        cleanup();
        let parsed: any = null;
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          parsed = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && parsed) {
          onProgress(100);
          resolve(parsed);
          return;
        }
        if (parsed?.error) {
          reject(new Error(parsed.error));
          return;
        }
        if (xhr.status === 413) {
          reject(new Error('Video file is too large for upload limit (max 50MB).'));
          return;
        }
        if (xhr.status === 404) {
          reject(new Error('Upload endpoint unavailable — please make sure the server is running.'));
          return;
        }
        if (xhr.status === 502 || xhr.status === 504) {
          reject(new Error('Upload timed out on server — try a shorter or smaller MP4 clip.'));
          return;
        }
        reject(new Error(`Could not upload video clip (HTTP ${xhr.status}).`));
      };

      xhr.ontimeout = () => {
        cleanup();
        reject(new Error('Upload timed out — try a shorter or smaller MP4 clip.'));
      };
      xhr.onerror = () => {
        cleanup();
        reject(new Error('Network error uploading video clip.'));
      };
      xhr.onabort = () => {
        cleanup();
        reject(new Error('Upload canceled.'));
      };
      xhr.send(formData);
    });

  const handleFileSelected = async (file: File) => {
    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;

    if (uploadedClip?.localPreviewUrl) {
      URL.revokeObjectURL(uploadedClip.localPreviewUrl);
    }

    setUploadError(null);
    setTrimNotice(null);
    setGenerateError(null);
    setRenderStatus('idle');
    setRenderedVideoUrl(null);
    setRenderedOrderId(null);
    stopRenderPolling();
    idempotencyKeyRef.current = null;

    const localPreviewUrl = (() => {
      try {
        return URL.createObjectURL(file);
      } catch {
        return undefined;
      }
    })();

    setUploadedClip({ url: '', fileName: file.name, localPreviewUrl });
    uploadProgressStateRef.current = { last: 0, at: performance.now() };
    setUploadProgress(0);
    setScanState('scanning');

    // Read metadata once & immediately revoke object URL in parallel with raw upload
    const metadataPromise = probeClientVideoMetadata(file).then((meta) => {
      if (uploadAbortRef.current !== controller) return meta;
      if (meta.durationSec > 10.05) {
        setTrimNotice(
          `Clip is ${meta.durationSec.toFixed(1)}s — best results are 5–10s on WaveSpeed.`
        );
      }
      return meta;
    });

    const uploadPromise = (async () => {
      // Direct browser upload to Cloudinary when NEXT_PUBLIC_CLOUDINARY_CONFIG is provided
      if (isCloudinaryConfigured()) {
        const cloud = await uploadVideoToCloudinary(file, {
          folder: 'nextwallstreet/videos',
          signal: controller.signal,
          onProgress: (pct) => {
            if (uploadAbortRef.current === controller) {
              publishUploadProgress(pct);
            }
          },
        });
        const meta = await metadataPromise;
        const finalDuration = cloud.durationSec ?? meta.durationSec;
        return {
          url: cloud.secureUrl,
          videoUrl: cloud.secureUrl,
          fileName: file.name,
          durationSec: finalDuration > 0 ? Math.min(10, finalDuration) : undefined,
          originalDurationSec: finalDuration > 0 ? finalDuration : undefined,
          trimmedTo10s: false,
          width: cloud.width ?? meta.width,
          height: cloud.height ?? meta.height,
          normalized: true,
          storageProvider: 'cloudinary',
          isPublicHttps: true,
        };
      }

      return uploadToServerWithProgress(file, controller.signal, (pct) => {
        if (uploadAbortRef.current === controller) {
          publishUploadProgress(pct);
        }
      });
    })();

    try {
      const [uploaded, meta] = await Promise.all([uploadPromise, metadataPromise]);
      if (uploadAbortRef.current !== controller) return;
      setUploadedClip({
        url: uploaded.videoUrl || uploaded.url,
        fileName: uploaded.fileName,
        localPreviewUrl,
        durationSec: uploaded.durationSec ?? (meta.durationSec > 0 ? meta.durationSec : undefined),
        originalDurationSec: uploaded.originalDurationSec,
        trimmedTo10s: uploaded.trimmedTo10s,
        width: uploaded.width ?? meta.width,
        height: uploaded.height ?? meta.height,
        normalized: uploaded.normalized,
        storageProvider: uploaded.storageProvider,
        isPublicHttps: uploaded.isPublicHttps,
      });
      if (uploaded.trimmedTo10s && uploaded.originalDurationSec) {
        setTrimNotice(
          `Clip duration: ${uploaded.originalDurationSec.toFixed(1)}s (WaveSpeed video-to-video).`
        );
      }
      setUploadProgress(100);
      setScanState('locked');
    } catch (err) {
      if (uploadAbortRef.current !== controller) return;
      setScanState('idle');
      setUploadProgress(null);
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
      setUploadedClip(null);
      setTrimNotice(null);
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      if (msg !== 'Upload canceled.') {
        setUploadError(msg);
      }
    } finally {
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
      }
    }
  };

  const handleClearClip = () => {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    if (uploadedClip?.localPreviewUrl) {
      URL.revokeObjectURL(uploadedClip.localPreviewUrl);
    }
    stopRenderPolling();
    idempotencyKeyRef.current = null;
    setUploadedClip(null);
    setScanState('idle');
    setUploadProgress(null);
    setTrimNotice(null);
    setUploadError(null);
    setGenerateError(null);
    setRenderStatus('idle');
    setRenderedVideoUrl(null);
    setRenderedOrderId(null);
  };

  const handleClearReferencePhoto = useCallback(() => {
    setReferencePhoto((current) => {
      if (current?.previewUrl) {
        URL.revokeObjectURL(current.previewUrl);
      }
      return null;
    });
    setReferenceError(null);
  }, []);

  const handleReferencePhotoSelected = async (file: File) => {
    setReferenceError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setReferenceError('Use a JPG, PNG, or WebP reference photo.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setReferenceError('Reference photo must be under 12MB.');
      return;
    }
    const localPreviewUrl = URL.createObjectURL(file);
    setReferenceUploading(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await fetch('/api/upload-photo', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        URL.revokeObjectURL(localPreviewUrl);
        setReferenceError(data.error || 'Could not upload reference photo.');
        return;
      }
      if (referencePhoto?.previewUrl) {
        URL.revokeObjectURL(referencePhoto.previewUrl);
      }
      setReferencePhoto({
        url: String(data.url),
        fileName: String(data.fileName || file.name),
        previewUrl: localPreviewUrl,
      });
      idempotencyKeyRef.current = null;
    } catch {
      URL.revokeObjectURL(localPreviewUrl);
      setReferenceError('Network error uploading reference photo.');
    } finally {
      setReferenceUploading(false);
    }
  };

  const startWaveSpeedPolling = (requestId: string, usedKeyIndex: number) => {
    stopRenderPolling();
    setRenderElapsedSec(0);
    elapsedIntervalRef.current = window.setInterval(() => {
      setRenderElapsedSec((sec) => sec + 1);
    }, 1000);

    const pollOnce = async () => {
      try {
        const fbUser = isFirebaseConfigured ? auth?.currentUser : null;
        const idToken = fbUser ? await fbUser.getIdToken().catch(() => '') : '';
        const res = await fetch(
          `/api/wavespeed?id=${encodeURIComponent(requestId)}&keyIndex=${encodeURIComponent(String(usedKeyIndex))}`,
          {
            headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          status?: 'rendering' | 'completed' | 'failed';
          videoUrl?: string | null;
          error?: string;
          credits?: number;
        };
        if (typeof data.credits === 'number') {
          setFirestoreCredits(data.credits);
          setSession((prev) => (prev ? { ...prev, credits: data.credits! } : prev));
        }
        if (data.status === 'completed' && data.videoUrl) {
          stopRenderPolling();
          setRenderedVideoUrl(data.videoUrl);
          setRenderStatus('completed');
          setRenderedOrderId(requestId);
          recordVideoHistory(requestId, data.videoUrl);
          setGenerating(false);
          return;
        }
        if (data.status === 'failed') {
          stopRenderPolling();
          setRenderStatus('failed');
          setGenerateError(data.error || 'WaveSpeed render failed.');
          setGenerating(false);
          if (fbUser) {
            void fetchUserCredits(fbUser.uid).then((latest) => {
              if (latest !== null) setFirestoreCredits(latest);
            });
          }
        }
      } catch {
        // Transient network hiccup — keep polling every 3s
      }
    };

    void pollOnce();
    pollIntervalRef.current = window.setInterval(() => {
      void pollOnce();
    }, 3000);
  };

  const handleGenerate = async () => {
    if (isSubmittingRef.current || generating) return;
    setGenerateError(null);

    // 1. Require Firebase login
    const fbUser = isFirebaseConfigured ? auth?.currentUser : null;
    if (isFirebaseConfigured && !fbUser) {
      setAuthMode('login');
      setAuthOpen(true);
      return;
    }

    // 2. Strict live Firestore balance gate before calling WaveSpeed API
    const liveBalance =
      fbUser && firestoreCredits !== null ? firestoreCredits : (session?.credits ?? 0);
    if (liveBalance < VIDEO_CREDIT_COST) {
      setSelectedPlan('enthusiast');
      setSelectedProductKey('rider');
      setCheckoutOpen(true);
      return;
    }

    if (!uploadedClip || scanState !== 'locked' || !uploadedClip.url) {
      setGenerateError(
        'Upload a phone video (.mp4/.mov/.webm) and wait for the upload to finish first.'
      );
      return;
    }

    if (!uploadedClip.url.startsWith('https://')) {
      setGenerateError(
        'Video must be uploaded to Cloudinary (public HTTPS URL) before rendering on WaveSpeed.'
      );
      return;
    }

    // 3. Immediately lock button against double-clicks
    isSubmittingRef.current = true;
    setGenerating(true);
    setRenderStatus('rendering');
    setRenderedVideoUrl(null);
    setRenderedOrderId(null);

    try {
      const idToken = fbUser ? await fbUser.getIdToken().catch(() => '') : '';
      const built = buildRideFxPrompt({
        recipeId: selectedRecipeId,
        vehicleType,
        aspectRatio,
        lookId: selectedRecipeId === 'one-overlook-four-looks' ? selectedLookId : undefined,
        strength,
        placeLabel: placeLabel || undefined,
      });

      const res = await fetch('/api/wavespeed', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          videoUrl: uploadedClip.url,
          prompt: built.prompt,
          aspectRatio,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (typeof data.credits === 'number') {
        setSession((prev) => (prev ? { ...prev, credits: data.credits } : prev));
        if (fbUser) {
          setFirestoreCredits(data.credits);
        }
      }
      if (res.status === 401) {
        setRenderStatus('idle');
        setGenerating(false);
        setAuthMode('login');
        setAuthOpen(true);
        return;
      }
      if (res.status === 402 || data.paywallRequired) {
        setRenderStatus('idle');
        setGenerating(false);
        setSelectedProductKey('rider');
        setCheckoutOpen(true);
        return;
      }
      if (!res.ok) {
        setRenderStatus('failed');
        setGenerating(false);
        setGenerateError(data.error || 'Could not start WaveSpeed render.');
        return;
      }

      const reqId = String(data.requestId || data.request_id || '').trim();
      const keyIndex = typeof data.usedKeyIndex === 'number' ? data.usedKeyIndex : 0;

      if (data.status === 'completed' && data.videoUrl) {
        setRenderedVideoUrl(String(data.videoUrl));
        setRenderStatus('completed');
        if (reqId) setRenderedOrderId(reqId);
        recordVideoHistory(reqId || String(Date.now()), String(data.videoUrl));
        setGenerating(false);
        return;
      }

      if (reqId) {
        setRenderedOrderId(reqId);
        startWaveSpeedPolling(reqId, keyIndex);
      } else {
        setRenderStatus('failed');
        setGenerating(false);
        setGenerateError('WaveSpeed did not return a requestId to poll.');
      }
    } catch {
      setRenderStatus('failed');
      setGenerating(false);
      setGenerateError('Network error starting WaveSpeed render. Please try again.');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleOpenPlan = useCallback((planId: PlanId) => {
    const currentUser = isFirebaseConfigured ? auth?.currentUser : null;
    if (isFirebaseConfigured && !currentUser) {
      setAuthMode('login');
      setAuthOpen(true);
      return;
    }
    setSelectedPlan(planId);
    setSelectedProductKey(PLAN_ID_TO_WHOP_KEY[planId]);
    setCheckoutOpen(true);
  }, []);

  const handlePrewarmProduct = useCallback((productKey: WhopProductKey) => {
    setPrewarmedProducts((prev) => (prev.includes(productKey) ? prev : [...prev, productKey]));
  }, []);

  const handleWhopCheckout = useCallback((productKey: WhopProductKey) => {
    const currentUser = isFirebaseConfigured ? auth?.currentUser : null;
    if (!currentUser) {
      setPrewarmedProducts((prev) => (prev.includes(productKey) ? prev : [...prev, productKey]));
      setAuthMode('login');
      setAuthOpen(true);
      return;
    }

    // Open pre-warmed Whop Embedded Checkout popup modal without leaving nextwallstreet.com
    setPrewarmedProducts((prev) => (prev.includes(productKey) ? prev : [...prev, productKey]));
    setSelectedProductKey(productKey);
    setSelectedPlan(WHOP_PRODUCTS[productKey].planId);
    setCheckoutOpen(true);
  }, []);

  const handleWhopPaymentComplete = useCallback(
    (info?: { productKey: WhopProductKey; creditsAdded?: number }) => {
      setCheckoutOpen(false);
      const label = info?.productKey ? WHOP_PRODUCTS[info.productKey]?.label : 'Credits';
      showPaymentToast(
        `Payment received for ${label}! Updating your latest credit balance automatically…`
      );
      void refreshSession();
      const uid = isFirebaseConfigured ? auth?.currentUser?.uid : null;
      if (uid) {
        void fetchUserCredits(uid)
          .then((latest) => {
            if (latest !== null) {
              setFirestoreCredits(latest);
            }
          })
          .catch(() => {
            // onSnapshot listener will also deliver the latest balance
          });
      }
    },
    [refreshSession, showPaymentToast]
  );

  const selectRecipe = useCallback(
    (
      nextRecipeId: string,
      opts?: {
        vehicleType?: VehicleType;
        lookId?: OverlookLookId;
        placeLabel?: string | null;
      }
    ) => {
      const matched = getRideFxRecipe(nextRecipeId) || RIDEFX_RECIPES[0];
      idempotencyKeyRef.current = null;
      setSelectedRecipeId(matched.id);
      setStrength(matched.defaultStrength);
      setVehicleType(opts?.vehicleType || matched.defaultVehicle);
      setPlaceLabel(opts?.placeLabel ?? null);
      if (opts?.lookId) {
        setSelectedLookId(opts.lookId);
      }
      if (!matched.supportsReferenceImage) {
        handleClearReferencePhoto();
      }
      setGenerateError(null);
    },
    [handleClearReferencePhoto]
  );

  const handleOpenTool = useCallback(
    (tool: ToolCardItem) => {
      const targetRecipeId = TOOL_TO_RECIPE_ID[tool.id] || 'sunset-beach-wheelie';
      selectRecipe(targetRecipeId, { vehicleType: tool.defaultVehicle });
      setEditorOpen(true);
    },
    [selectRecipe]
  );

  const handleMakeThis = useCallback(
    (item: ShowcaseItem) => {
      const targetRecipeId = item.recipeId || item.id || 'sunset-beach-wheelie';
      selectRecipe(targetRecipeId, {
        vehicleType: item.vehicleType,
        lookId: item.lookId,
        placeLabel: item.placeLabel ?? null,
      });
      setEditorOpen(true);
    },
    [selectRecipe]
  );

  const handleSelectCarouselRecipe = useCallback(
    (selection: CarouselRecipeSelection) => {
      selectRecipe(selection.recipeId, {
        vehicleType: selection.vehicleType,
        lookId: selection.lookId,
        placeLabel: selection.placeLabel ?? null,
      });
      setEditorOpen(true);
    },
    [selectRecipe]
  );

  const openLoginModal = useCallback(() => {
    setAuthMode('login');
    setAuthOpen(true);
  }, []);

  const openSignUpModal = useCallback(() => {
    setAuthMode('signup');
    setAuthOpen(true);
  }, []);

  const handleStartCreating = useCallback(() => setEditorOpen(true), []);
  const handleOpenCredits = useCallback(() => handleOpenPlan('enthusiast'), [handleOpenPlan]);
  const scrollToExamples = useCallback(() => scrollToId('showcase'), [scrollToId]);
  const scrollToTools = useCallback(() => scrollToId('tools'), [scrollToId]);

  const selectedRecipe = getRideFxRecipe(selectedRecipeId) || RIDEFX_RECIPES[0];
  const isLooksRecipe = selectedRecipe.id === 'one-overlook-four-looks';
  const activeLookMeta = OVERLOOK_LOOK_PROMPTS[selectedLookId] || OVERLOOK_LOOK_PROMPTS.sunset;
  const displayedCredits =
    localAccount?.uid
      ? (firestoreCredits ?? 0)
      : (firestoreCredits ?? session?.credits ?? 0);
  const hasCredits = displayedCredits >= VIDEO_CREDIT_COST;

  const selectedOptionLabel = `${selectedRecipe.toolLabel} — ${selectedRecipe.title}${
    isLooksRecipe
      ? ` (${activeLookMeta.label} · ${Math.round(strength * 100)}%)`
      : placeLabel
      ? ` (${placeLabel})`
      : ''
  }`;

  const orderRouteMatch = path.match(/^\/order\/([a-zA-Z0-9_-]+)$/);
  const isAdminRoute = path === '/admin' || path === '/studio';
  const isToolsRoute = path === '/tools';
  const isPricingRoute = path === '/pricing';

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#050505] pb-[72px] text-[#f5f5f7] md:pb-0">
        <KineticBackground />

        <TopNav
          credits={displayedCredits}
          activePath={path}
          account={localAccount}
          onNavigate={navigate}
          onOpenLogin={openLoginModal}
          onOpenSignUp={openSignUpModal}
          onOpenProfile={openLoginModal}
          onOpenCredits={handleOpenCredits}
        />

        {isAdminRoute ? (
          <AdminStudio onNavigate={navigate} />
        ) : orderRouteMatch ? (
          <OrderView orderId={orderRouteMatch[1]} onNavigate={navigate} />
        ) : isToolsRoute ? (
          <main className="relative z-10">
            <MobileToolsPage
              onSelectTool={({ recipeId, vehicleType: vt, lookId }) => {
                selectRecipe(recipeId, { vehicleType: vt, lookId });
                setEditorOpen(true);
              }}
            />
          </main>
        ) : isPricingRoute ? (
          <main className="relative z-10">
            <PricingSection
              standalonePricing
              onSelectPlan={handleOpenPlan}
              onSelectProduct={handleWhopCheckout}
              onPrewarmProduct={handlePrewarmProduct}
              onStartCreating={handleStartCreating}
            />
          </main>
        ) : (
          <main className="relative z-10">
            {/* 1. Hero Section */}
            <HeroDualPhone
              onUploadClick={handleStartCreating}
              onSeeExamples={scrollToExamples}
              onSeeTools={scrollToTools}
            />

            {/* 2. TOOLS */}
            <ToolCardsRow onOpenTool={handleOpenTool} />

            {/* 3. MADE WITH NEXTWALLSTREET */}
            <MadeWithShowcase onMakeThis={handleMakeThis} />

            {/* 4. PLACES TO RIDE & LIGHT AND WEATHER */}
            <PresetCarousels onSelectRecipe={handleSelectCarouselRecipe} />

            {/* 5. HOW IT WORKS, PRICING, HOW CREDITS WORK, NEED MORE CREDITS, FAQ & BOTTOM CTA */}
            <PricingSection
              onSelectPlan={handleOpenPlan}
              onSelectProduct={handleWhopCheckout}
              onPrewarmProduct={handlePrewarmProduct}
              onStartCreating={handleStartCreating}
            />
          </main>
        )}

        {/* Exact 3-Column NextWallStreet Footer */}
        <footer className="relative z-10 border-t border-[#1c1c1f] bg-[#050505]">
          <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 px-4 py-14 text-xs sm:px-6 md:grid-cols-[1.6fr_1fr_1fr] lg:px-8">
            <div>
              <span className="inline-flex text-[22px] leading-none sm:text-[28px]">
                <ChromeText
                  text="NEXTWALLSTREET"
                  chromeWeight="nav"
                  withGlint={false}
                  stretchX={1.24}
                  stretchY={0.96}
                  letterSpacing={2.8}
                  wordSpacing={0}
                  fontSize={50}
                  viewBoxWidth={1020}
                  viewBoxHeight={76}
                />
              </span>
              <p className="mt-2.5 inline-flex flex-wrap items-center gap-1.5 font-['Montserrat',var(--font-sans)] text-[10px] font-medium uppercase tracking-[0.15em]">
                <span className="bg-gradient-to-r from-[#f5f5f7] via-[#c7c9ce] to-[#f0f0f2] bg-clip-text text-transparent">
                  Made in India
                </span>
                <span aria-hidden="true" className="text-[#d6b86f]">•</span>
                <span className="bg-gradient-to-r from-[#d8dae0] via-[#a9adb6] to-[#e4e6eb] bg-clip-text text-transparent">
                  The World&apos;s #1 Culture App
                </span>
                <img
                  src="/assets/gold-trophy-1.png"
                  alt=""
                  aria-hidden="true"
                  className="h-[22px] w-auto shrink-0 object-contain drop-shadow-[0_0_6px_rgba(245,200,76,0.4)]"
                />
              </p>
              <p className="mt-2 max-w-xs text-[12px] leading-relaxed text-zinc-500">
                AI video tools built for vehicle and bike creators.
              </p>
            </div>

            <div>
              <h4 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                Tools
              </h4>
              <ul className="mt-3.5 space-y-2.5 text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      selectRecipe('sunset-beach-wheelie');
                      setEditorOpen(true);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Background Swap
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      selectRecipe('white-bike-to-red-bike', { vehicleType: 'motorcycle' });
                      setEditorOpen(true);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Bike Swap
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      selectRecipe('rider-turned-raider');
                      setEditorOpen(true);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Character Swap
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      selectRecipe('one-overlook-four-looks', { lookId: 'sunset' });
                      setEditorOpen(true);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Lighting &amp; Weather
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      selectRecipe('beach-cruiser-pursuit');
                      setEditorOpen(true);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Car Chase
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Image Generator
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                Company
              </h4>
              <ul className="mt-3.5 space-y-2.5 text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('pricing')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Pricing
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('pricing')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Promotions
                  </button>
                </li>
                <li>
                  <a
                    href="mailto:support@nextwallstreet.com"
                    className="hover:text-white transition-colors"
                  >
                    Contact
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Terms
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Privacy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToId('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Refunds
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[#18181b]">
            <div className="mx-auto max-w-[1400px] px-4 py-6 text-[11px] text-zinc-500 sm:px-6 lg:px-8">
              <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
                <span>© 2026 NextWallStreet. All rights reserved.</span>
                <span>Made for riders.</span>
              </div>
              <p className="mt-2 text-[10.5px] text-zinc-600">
                NextWallStreet uses AI to make videos and pictures. Results may vary, and we
                can&apos;t guarantee a perfect result every time. Failed renders are
                refunded automatically. See our{' '}
                <button
                  type="button"
                  onClick={() => scrollToId('faq')}
                  className="underline decoration-zinc-700 underline-offset-2 hover:text-zinc-400 cursor-pointer"
                >
                  Terms
                </button>
                .
              </p>
            </div>
          </div>
        </footer>

        <MobileBottomNav
          activePath={path}
          account={localAccount}
          onNavigate={navigate}
          onOpenLogin={openLoginModal}
        />

        <OfflineIndicator />

        {/* Editor Modal (opened by CTAs, keeps landing page 100% faithful to NextWallStreet layout) */}
        <AnimatePresence>
          {editorOpen && (
            <div
              className="fixed inset-0 z-[55] flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ridefx-editor-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setEditorOpen(false)}
                className="absolute inset-0 bg-black/92"
              />

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#222224] bg-[#0b0b0d] shadow-2xl"
              >
                <div
                  className={`flex items-start justify-between gap-4 border-b border-[#1f1f22] px-6 py-4 transition-opacity duration-200 ${
                    !hasCredits ? 'pointer-events-none select-none opacity-25 brightness-50' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <h2
                      id="ridefx-editor-title"
                      className="font-display text-2xl font-extrabold uppercase leading-none tracking-[0.06em] text-white sm:text-3xl"
                    >
                      UPLOAD YOUR CLIP
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">
                      {selectedOptionLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    aria-label="Close editor"
                    className="rounded-md border border-[#2a2a2e] p-1.5 text-zinc-400 hover:border-white/40 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div
                  className={`overflow-y-auto p-6 transition-opacity duration-200 ${
                    !hasCredits
                      ? 'pointer-events-none select-none opacity-30 brightness-[0.38] saturate-50'
                      : ''
                  }`}
                  aria-hidden={!hasCredits}
                >
                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <div className="space-y-5 lg:col-span-7">
                      <StudioDropzone
                        clip={uploadedClip}
                        scanState={scanState}
                        uploadProgress={uploadProgress}
                        onFileSelected={(file) => void handleFileSelected(file)}
                        onClear={handleClearClip}
                        errorMessage={uploadError}
                      />
                      {trimNotice && (
                        <p className="text-[11px] font-mono text-[#C8FF00]/90">
                          {trimNotice}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-2 rounded-xl border border-[#222224] bg-[#08080a] p-3.5">
                          <p className="text-xs font-semibold text-zinc-100">2. Vehicle</p>
                          <div className="grid grid-cols-2 gap-2">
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
                              <span>Bike</span>
                            </button>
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
                              <span>Vehicle</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 rounded-xl border border-[#222224] bg-[#08080a] p-3.5">
                          <p className="text-xs font-semibold text-zinc-100">3. Framing</p>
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
                                {ratio === '9:16' ? '9:16' : '16:9'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 rounded-xl border border-[#222224] bg-[#08080a] p-3.5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <label
                            htmlFor="recipe-select"
                            className="text-xs font-semibold text-zinc-200"
                          >
                            4. Pick what to change
                          </label>
                          <select
                            id="recipe-select"
                            value={selectedRecipeId}
                            onChange={(e) => selectRecipe(e.target.value)}
                            className="w-full rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-2 text-xs text-zinc-100 focus:border-[#C8FF00] focus:outline-none sm:w-80"
                          >
                            {RIDEFX_RECIPES.map((recipe) => (
                              <option key={recipe.id} value={recipe.id}>
                                {recipe.title} — {recipe.toolLabel}
                              </option>
                            ))}
                          </select>
                        </div>

                        <p className="text-[11px] leading-relaxed text-zinc-400">
                          {selectedRecipe.promptHint}
                        </p>

                        {/* Look selector + Strength slider for "One overlook, four looks" */}
                        {isLooksRecipe && (
                          <div className="space-y-3 border-t border-[#1c1c20] pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-zinc-200">
                                Look
                              </span>
                              <div
                                role="group"
                                aria-label="Select lighting and weather look"
                                className="flex flex-wrap gap-1.5"
                              >
                                {OVERLOOK_LOOK_IDS.map((lid) => {
                                  const meta = OVERLOOK_LOOK_PROMPTS[lid];
                                  const active = lid === selectedLookId;
                                  return (
                                    <button
                                      key={lid}
                                      type="button"
                                      onClick={() => {
                                        idempotencyKeyRef.current = null;
                                        setSelectedLookId(lid);
                                      }}
                                      aria-pressed={active}
                                      className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                        active
                                          ? 'border-[#C8FF00] bg-[#C8FF00] text-[#050505]'
                                          : 'border-[#2c2c30] bg-[#111113] text-zinc-300 hover:border-white/40 hover:text-white'
                                      }`}
                                    >
                                      {meta.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <label
                                  htmlFor="ridefx-strength-slider"
                                  className="font-semibold text-zinc-200"
                                >
                                  Look strength
                                </label>
                                <span className="font-mono text-[#C8FF00] tabular-nums">
                                  {Math.round(strength * 100)}%
                                </span>
                              </div>
                              <input
                                id="ridefx-strength-slider"
                                type="range"
                                min={0.3}
                                max={1}
                                step={0.05}
                                value={strength}
                                onChange={(e) => {
                                  idempotencyKeyRef.current = null;
                                  setStrength(Number(e.target.value));
                                }}
                                className="h-1.5 w-full cursor-pointer accent-[#C8FF00]"
                              />
                            </div>
                          </div>
                        )}

                        {/* Optional reference photo upload for Bike Swap, Character Swap & Car Chase */}
                        {selectedRecipe.supportsReferenceImage && (
                          <div className="space-y-2 border-t border-[#1c1c20] pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-zinc-200">
                                {selectedRecipe.referenceLabel || 'Optional reference photo'}
                              </span>
                              {referencePhoto && (
                                <button
                                  type="button"
                                  onClick={handleClearReferencePhoto}
                                  className="text-[11px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </div>

                            {referencePhoto ? (
                              <div className="flex items-center gap-3 rounded-lg border border-[#2c2c30] bg-[#050505] p-2">
                                <img
                                  src={referencePhoto.previewUrl}
                                  alt="Reference target"
                                  className="h-11 w-11 rounded object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-mono text-[11px] text-zinc-200">
                                    {referencePhoto.fileName}
                                  </p>
                                  <p className="text-[10.5px] text-[#C8FF00]">
                                    Attached for WaveSpeed conditioning
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#2f2f35] bg-[#050505] px-3 py-2.5 text-[11px] font-medium text-zinc-300 transition-colors hover:border-[#C8FF00]/65 hover:text-white">
                                {referenceUploading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C8FF00]" />
                                ) : (
                                  <ImagePlus className="h-3.5 w-3.5 text-[#C8FF00]" />
                                )}
                                <span>
                                  {referenceUploading
                                    ? 'Uploading photo...'
                                    : 'Upload JPG / PNG / WebP (optional)'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="sr-only"
                                  disabled={referenceUploading}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleReferencePhotoSelected(file);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            )}

                            {selectedRecipe.referenceHint && !referencePhoto && (
                              <p className="text-[10.5px] text-zinc-500">
                                {selectedRecipe.referenceHint}
                              </p>
                            )}
                            {referenceError && (
                              <p role="alert" className="text-[11px] text-rose-400">
                                {referenceError}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {generateError && (
                        <p role="alert" className="text-xs font-medium text-rose-400">
                          {generateError}
                        </p>
                      )}

                      {/* Live Credit Cost & Paywall Status Bar */}
                      {(() => {
                        const secForEstimate = Math.max(
                          1,
                          Math.min(10, Math.round(uploadedClip?.durationSec || 8))
                        );
                        const isChase = selectedRecipe.id.includes('chase');
                        const isWeatherOrLight = selectedRecipe.id === 'one-overlook-four-looks';
                        const estPlanCredits = isChase
                          ? secForEstimate * 4
                          : isWeatherOrLight
                          ? secForEstimate * 4 + 1
                          : secForEstimate * 3;
                        const balanceCredits = displayedCredits;

                        return (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#222224] bg-[#08080a] px-3.5 py-2.5 text-[11px]">
                              <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                                <span className="font-mono font-semibold text-white tabular-nums">
                                  Cost: {VIDEO_CREDIT_COST} credits
                                </span>
                                <span className="text-zinc-500">·</span>
                                <span className="text-zinc-400 tabular-nums">
                                  Est. {estPlanCredits} plan cr ({secForEstimate}s HD)
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-zinc-400 tabular-nums">
                                  Balance: <strong className="text-white">{balanceCredits}</strong>
                                </span>
                                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-zinc-200">
                                  {localAccount?.uid ? 'Firestore Live' : 'Sign In Required'}
                                </span>
                              </div>
                            </div>

                            {!hasCredits && (
                              <div className="rounded-xl border border-[#C8FF00]/35 bg-[#C8FF00]/[0.05] p-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="min-w-0">
                                    <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#C8FF00]">
                                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Top-Up Required · {VIDEO_CREDIT_COST} Credits</span>
                                    </p>
                                    <p className="mt-1 text-xs text-zinc-300 tabular-nums">
                                      Balance: {balanceCredits} credits · One-time passes start at ₹999 (100 credits).
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 flex-wrap gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleWhopCheckout('rider')}
                                      className="rounded-md bg-[#C8FF00] px-2.5 py-1.5 text-[11px] font-extrabold text-[#050505] hover:bg-[#d8ff40] cursor-pointer"
                                    >
                                      Rider ₹999 · 100 cr
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleWhopCheckout('basic')}
                                      className="rounded-md border border-white/20 bg-[#111113] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#C8FF00] cursor-pointer"
                                    >
                                      Basic ₹2,899 · 220 cr
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleWhopCheckout('creator')}
                                      className="rounded-md border border-white/20 bg-[#111113] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#C8FF00] cursor-pointer"
                                    >
                                      Creator ₹5,899 · 600 cr
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => void handleGenerate()}
                        disabled={generating || scanState === 'scanning'}
                        aria-busy={generating}
                        className="flex w-full items-center justify-center gap-2 rounded-md bg-[#C8FF00] px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-[#050505] hover:bg-[#d8ff40] disabled:cursor-not-allowed disabled:opacity-65 transition-colors cursor-pointer sm:text-sm"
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
                            ? renderStatus === 'rendering'
                              ? `Rendering (${renderElapsedSec}s)...`
                              : 'Starting render...'
                            : !hasCredits
                            ? 'Top Up Credits to Make It'
                            : 'Make It'}
                        </span>
                        {!generating && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                      </button>

                      {(myOrders.length > 0 || videoHistory.length > 0) && (
                        <div className="border-t border-[#1f1f22] pt-3">
                          <p className="font-mono text-[10.5px] text-zinc-400">
                            Your videos ({myOrders.length || videoHistory.length})
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {myOrders.slice(0, 4).map((ord) => (
                              <button
                                key={ord.id}
                                type="button"
                                onClick={() => {
                                  setEditorOpen(false);
                                  navigate(`/order/${ord.id}`);
                                }}
                                className="inline-flex items-center gap-2 rounded-md border border-[#222224] bg-[#050505] px-2.5 py-1 text-xs text-zinc-200 hover:border-[#C8FF00] cursor-pointer"
                              >
                                <span className="font-mono font-semibold">{ord.id}</span>
                              </button>
                            ))}
                            {myOrders.length === 0 &&
                              videoHistory.slice(0, 4).map((entry) => (
                                <a
                                  key={entry.orderId}
                                  href={entry.videoUrl}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  className="inline-flex items-center gap-2 rounded-md border border-[#222224] bg-[#050505] px-2.5 py-1 text-xs text-zinc-200 hover:border-[#C8FF00]"
                                >
                                  <span className="font-mono font-semibold">{entry.orderId}</span>
                                </a>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: Clean Recipe Preview / Live Rendered Video */}
                    <div className="lg:col-span-5">
                      <div className="overflow-hidden rounded-2xl border border-[#222224] bg-[#050505]">
                        <div className="relative aspect-[9/14] max-h-[430px] w-full overflow-hidden bg-black">
                          {renderStatus === 'completed' && renderedVideoUrl ? (
                            <video
                              key={renderedVideoUrl}
                              src={renderedVideoUrl}
                              controls
                              autoPlay
                              loop
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-contain bg-black"
                            />
                          ) : isLooksRecipe ? (
                            <img
                              src={activeLookMeta.image}
                              alt={`${activeLookMeta.label} look preview`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <LoopingVideo
                              key={selectedRecipe.id}
                              src={selectedRecipe.previewVideoUrl}
                              fallbackSrc={selectedRecipe.previewFallbackUrl}
                              priority
                              active={hasCredits}
                              allowWhileModalOpen={hasCredits}
                              ariaLabel={`${selectedRecipe.title} preview`}
                              className="h-full w-full object-cover"
                            />
                          )}

                          {renderStatus === 'rendering' && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/72 px-4 text-center">
                              <Loader2 className="h-8 w-8 animate-spin text-[#C8FF00]" aria-hidden="true" />
                              <p className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C8FF00]">
                                Rendering on WaveSpeed
                              </p>
                              <p className="mt-1 font-mono text-[11px] text-zinc-300 tabular-nums">
                                {aspectRatio} · {vehicleType === 'motorcycle' ? 'Bike' : 'Vehicle'} · {renderElapsedSec}s
                              </p>
                            </div>
                          )}

                          {renderStatus !== 'completed' && (
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3.5">
                              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C8FF00]">
                                {selectedRecipe.toolLabel}
                              </p>
                              <p className="mt-0.5 text-sm font-bold text-white">
                                {selectedRecipe.title}
                              </p>
                            </div>
                          )}

                          {!hasCredits && (
                            <button
                              type="button"
                              onClick={() => handleOpenPlan('enthusiast')}
                              className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/40 bg-black/85 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C8FF00] hover:bg-black/95 transition-colors cursor-pointer"
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>Whop Paywall</span>
                            </button>
                          )}
                        </div>

                        {renderStatus === 'completed' && renderedVideoUrl && (
                          <div className="flex items-center justify-between gap-2 border-t border-[#1f1f22] bg-[#0b0b0d] p-3">
                            <a
                              href={renderedVideoUrl}
                              download={`nextwallstreet-${selectedRecipe.id}.mp4`}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#C8FF00] px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-[#050505] hover:bg-[#d8ff40] transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Download MP4</span>
                            </a>
                            {renderedOrderId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditorOpen(false);
                                  navigate(`/order/${renderedOrderId}`);
                                }}
                                className="rounded-md border border-[#2c2c30] bg-[#111113] px-3 py-2 text-[11px] font-semibold text-zinc-200 hover:border-[#C8FF00] hover:text-white cursor-pointer"
                              >
                                Details
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Darker Paywall Top-Up Overlay sitting directly over the visible upload editor */}
                {!hasCredits && (
                  <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/68 p-4 sm:p-6">
                    <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#C8FF00]/40 bg-[#09090b]/96 shadow-[0_32px_96px_rgba(0,0,0,0.95),0_0_52px_rgba(200,255,0,0.1)]">
                      {/* Electric-lime top accent bar */}
                      <div
                        aria-hidden="true"
                        className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#C8FF00] to-transparent"
                      />

                      <button
                        type="button"
                        onClick={() => setEditorOpen(false)}
                        aria-label="Close paywall"
                        className="absolute right-3.5 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/70 text-zinc-400 transition-colors hover:border-white/40 hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <div className="p-5 sm:p-7">
                        <div className="flex flex-col items-center text-center">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/40 bg-[#C8FF00]/10 px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#C8FF00]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Credits Required to Upload</span>
                          </span>
                          <h3 className="mt-3 font-display text-xl font-extrabold uppercase tracking-tight text-white sm:text-2xl">
                            Unlock Upload &amp; Start Creating
                          </h3>
                          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400 sm:text-[13px]">
                            The studio editor is ready right behind this screen. Top up once to upload your clip and render HD video swaps instantly.
                          </p>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                          {(
                            [
                              {
                                key: 'rider' as WhopProductKey,
                                badge: 'Starter',
                                videos: Math.floor(WHOP_PRODUCTS.rider.credits / VIDEO_CREDIT_COST),
                                featured: false,
                              },
                              {
                                key: 'basic' as WhopProductKey,
                                badge: 'Most Popular',
                                videos: Math.floor(WHOP_PRODUCTS.basic.credits / VIDEO_CREDIT_COST),
                                featured: true,
                              },
                              {
                                key: 'creator' as WhopProductKey,
                                badge: 'Best Value',
                                videos: Math.floor(WHOP_PRODUCTS.creator.credits / VIDEO_CREDIT_COST),
                                featured: false,
                              },
                            ] as const
                          ).map((tier) => {
                            const product = WHOP_PRODUCTS[tier.key];
                            return (
                              <button
                                key={tier.key}
                                type="button"
                                onMouseEnter={() => handlePrewarmProduct(tier.key)}
                                onFocus={() => handlePrewarmProduct(tier.key)}
                                onClick={() => handleWhopCheckout(tier.key)}
                                className={`group relative flex flex-col items-start rounded-xl border p-4 text-left transition-all cursor-pointer ${
                                  tier.featured
                                    ? 'border-[#C8FF00]/80 bg-[#C8FF00]/[0.07] shadow-[0_0_28px_rgba(200,255,0,0.14)] hover:bg-[#C8FF00]/[0.12]'
                                    : 'border-[#26262a] bg-[#0f0f12] hover:border-[#C8FF00]/55 hover:bg-[#141418]'
                                }`}
                              >
                                <span
                                  className={`font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] ${
                                    tier.featured ? 'text-[#C8FF00]' : 'text-zinc-400'
                                  }`}
                                >
                                  {tier.badge}
                                </span>
                                <span className="mt-1 font-display text-base font-extrabold text-white">
                                  {product.label}
                                </span>
                                <span className="mt-2 font-display text-2xl font-extrabold text-white tabular-nums">
                                  ₹{product.priceInr.toLocaleString('en-IN')}
                                </span>
                                <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#C8FF00] tabular-nums">
                                  <Zap className="h-3 w-3" aria-hidden="true" />
                                  <span>{product.credits} credits</span>
                                </span>
                                <span className="mt-0.5 text-[11px] text-zinc-400 tabular-nums">
                                  Up to {tier.videos} HD videos
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-5 space-y-2.5">
                          <button
                            type="button"
                            onMouseEnter={() => handlePrewarmProduct('basic')}
                            onClick={() => handleWhopCheckout('basic')}
                            className="btn-lime-glow flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#050505] transition-all cursor-pointer sm:text-sm"
                          >
                            <Zap className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                            <span>
                              Top Up &amp; Unlock Now · ₹{WHOP_PRODUCTS.basic.priceInr.toLocaleString('en-IN')}
                            </span>
                            <ArrowRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                          </button>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                            <span className="font-mono tabular-nums">
                              Your balance: <strong className="text-zinc-200">{displayedCredits} credits</strong> · {VIDEO_CREDIT_COST}/video
                            </span>
                            {!localAccount?.uid ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAuthMode('login');
                                  setAuthOpen(true);
                                }}
                                className="font-semibold text-[#C8FF00] hover:underline cursor-pointer"
                              >
                                Already topped up? Sign in
                              </button>
                            ) : (
                              <span className="font-mono text-zinc-500">One-time payment · Instant unlock</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {paymentToast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="fixed right-4 top-20 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border border-[#C8FF00]/50 bg-[#0d1206] px-4 py-3 text-xs text-zinc-100 shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8FF00]" aria-hidden="true" />
              <p className="flex-1 leading-relaxed">{paymentToast}</p>
              <button
                type="button"
                onClick={() => setPaymentToast(null)}
                aria-label="Close payment notification"
                className="rounded p-0.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AuthModal
          isOpen={authOpen}
          initialMode={authMode}
          account={localAccount}
          credits={displayedCredits}
          onClose={() => setAuthOpen(false)}
          onSaveAccount={(profile, fsProfile) => {
            setLocalAccount(profile);
            if (fsProfile) {
              setVideoHistory(fsProfile.videoHistory);
              setFirestoreCredits(fsProfile.credits);
              if (fsProfile.email && fsProfile.email.includes('@')) {
                void handleBindEmail(fsProfile.email);
              }
            }
          }}
          onLogout={() => {
            setLocalAccount(null);
            setVideoHistory([]);
            setFirestoreCredits(null);
          }}
          onOpenCredits={() => handleOpenPlan('enthusiast')}
        />

        <WhopCheckoutModal
          isOpen={checkoutOpen}
          productKey={selectedProductKey}
          prewarmKeys={prewarmedProducts}
          selectedPlan={selectedPlan}
          onSelectProduct={setSelectedProductKey}
          onSelectPlan={setSelectedPlan}
          user={
            localAccount?.uid
              ? {
                  uid: localAccount.uid,
                  email: localAccount.email,
                  name: localAccount.name,
                }
              : isFirebaseConfigured && auth?.currentUser
              ? {
                  uid: auth.currentUser.uid,
                  email: auth.currentUser.email,
                  name: auth.currentUser.displayName,
                }
              : null
          }
          session={session}
          onClose={() => setCheckoutOpen(false)}
          onPaymentComplete={handleWhopPaymentComplete}
          onSessionRefresh={refreshSession}
        />
      </div>
    </MotionConfig>
  );
}
