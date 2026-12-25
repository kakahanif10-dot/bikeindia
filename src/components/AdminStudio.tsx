import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Lock,
  LogOut,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import type { VideoOrder } from '../types';
import { formatOrderTimestamp, getOrderStatusMeta } from '../utils/studio';

interface AdminStudioProps {
  onNavigate: (path: string) => void;
}

export function AdminStudio({ onNavigate }: AdminStudioProps) {
  // Admin token is kept strictly in React memory (never persisted to localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [statusLoading, setStatusLoading] = useState(true);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [orders, setOrders] = useState<VideoOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [overrideOrder, setOverrideOrder] = useState<VideoOrder | null>(null);
  const [overrideUrl, setOverrideUrl] = useState('');
  const [overrideFile, setOverrideFile] = useState<File | null>(null);
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (res.ok) {
          const data = (await res.json()) as { needsSetup: boolean };
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } finally {
        setStatusLoading(false);
      }
    };
    void checkStatus();
  }, []);

  const fetchOrders = useCallback(async (activeToken: string) => {
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { orders: VideoOrder[] };
        setOrders(data.orders || []);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void fetchOrders(token);
    }
  }, [fetchOrders, token]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (needsSetup) {
      if (password.length < 8) {
        setAuthError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        if (data.needsSetup) setNeedsSetup(true);
        return;
      }
      setNeedsSetup(false);
      setPassword('');
      setConfirmPassword('');
      setToken(data.token);
    } catch {
      setAuthError('Network error while connecting to studio auth.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideOrder || !token) return;
    setOverrideError(null);
    if (!overrideFile && !overrideUrl.trim()) {
      setOverrideError('Upload an MP4/WebM/MOV file or paste a valid https:// video URL.');
      return;
    }

    setOverrideSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('orderId', overrideOrder.id);
      if (overrideFile) {
        formData.append('video', overrideFile);
      } else {
        formData.append('videoUrl', overrideUrl.trim());
      }

      const res = await fetch('/api/admin/override', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setOverrideError(data.error || 'Override upload failed.');
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === data.order.id ? data.order : o))
      );
      setOverrideOrder(null);
      setOverrideUrl('');
      setOverrideFile(null);
    } catch {
      setOverrideError('Network error during override upload.');
    } finally {
      setOverrideSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <main className="relative z-10 mx-auto max-w-[1280px] px-4 py-16 text-sm text-zinc-400">
        Checking Studio access...
      </main>
    );
  }

  if (!token) {
    return (
      <main className="relative z-10 mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-[#222224] bg-[#111113] p-7">
          <div className="flex items-center gap-2 font-mono text-xs text-[#C8FF00]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Studio · Protected Route</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">
            {needsSetup ? 'Set Admin Studio Password' : 'Sign in to Admin Studio'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            {needsSetup
              ? 'ADMIN_STUDIO_PASSWORD is not configured in environment secrets yet. Claim your one-time studio password below to manage raw clips and manual video overrides.'
              : 'Enter your studio password to download customer raw .mp4/.mov clips and push finished 4K overrides live.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="studio-password"
                className="block text-xs font-medium text-zinc-300"
              >
                {needsSetup ? 'Create Password (min 8 characters)' : 'Studio Password'}
              </label>
              <input
                id="studio-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                className="mt-1.5 w-full rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-2.5 text-sm text-zinc-100 focus:border-[#C8FF00] focus:outline-none"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="studio-password-confirm"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Confirm Password
                </label>
                <input
                  id="studio-password-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="mt-1.5 w-full rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-2.5 text-sm text-zinc-100 focus:border-[#C8FF00] focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="text-xs text-rose-400">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-md bg-[#C8FF00] px-4 py-2.5 text-sm font-bold text-[#050505] hover:bg-[#d8ff40] disabled:opacity-60 cursor-pointer"
            >
              {authSubmitting
                ? 'Verifying...'
                : needsSetup
                ? 'Claim Studio Access'
                : 'Unlock Studio'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="relative z-10 mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[#222224] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#C8FF00]">
            NextWallStreet Operations · /admin
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            V2V Clip Queue &amp; Manual Override Studio
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => token && void fetchOrders(token)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c30] bg-[#111113] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#C8FF00] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setToken(null)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c30] bg-[#111113] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-rose-400 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Numeric summary strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-[#222224] pb-6">
        {[
          { label: 'Total Orders', value: orders.length, color: 'text-white' },
          {
            label: 'Queued Manual',
            value: orders.filter((o) => o.status === 'queued_manual').length,
            color: 'text-amber-300',
          },
          {
            label: 'Rendering',
            value: orders.filter((o) => o.status === 'rendering').length,
            color: 'text-sky-300',
          },
          {
            label: 'Completed',
            value: orders.filter((o) => o.status === 'completed').length,
            color: 'text-[#C8FF00]',
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[#222224] bg-[#111113] p-4">
            <p className="text-xs text-zinc-400">{stat.label}</p>
            <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Orders Table with Raw Video Clip Preview & Download */}
      <div className="mt-6 overflow-x-auto rounded-xl border border-[#222224] bg-[#111113]">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#222224] font-mono text-zinc-400">
              <th className="px-4 py-3 font-medium">Order ID</th>
              <th className="px-4 py-3 font-medium">Timestamp</th>
              <th className="px-4 py-3 font-medium">Raw Uploaded Clip</th>
              <th className="px-4 py-3 font-medium">Preset &amp; Vehicle</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222224]">
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-zinc-400">
                  No orders in the queue yet.
                </td>
              </tr>
            )}
            {orders.map((order) => {
              const meta = getOrderStatusMeta(order.status);
              const rawSourceUrl = order.originalVideoUrl || order.originalImageUrl;
              const downloadHref = rawSourceUrl.startsWith('/api/media/')
                ? `${rawSourceUrl}?download=1`
                : rawSourceUrl;

              return (
                <tr key={order.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3 font-mono font-semibold text-zinc-100 tabular-nums">
                    <a
                      href={`/order/${order.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/order/${order.id}`);
                      }}
                      className="inline-flex items-center gap-1 hover:text-[#C8FF00]"
                    >
                      {order.id}
                      <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </a>
                  </td>
                  <td className="px-4 py-3 font-mono text-zinc-400 tabular-nums">
                    {formatOrderTimestamp(order.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {order.originalVideoUrl ? (
                        <video
                          src={order.originalVideoUrl}
                          muted
                          loop
                          playsInline
                          preload="none"
                          onMouseEnter={(e) => {
                            void e.currentTarget.play().catch(() => {});
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.pause();
                          }}
                          className="h-12 w-10 rounded-md border border-white/10 bg-black object-cover"
                        />
                      ) : (
                        <img
                          src={order.originalImageUrl}
                          alt={`Source media for ${order.id}`}
                          referrerPolicy="no-referrer"
                          className="h-10 w-16 rounded-md border border-white/10 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="max-w-[180px] truncate font-mono text-zinc-200">
                          {order.originalFileName}
                        </p>
                        <a
                          href={downloadHref}
                          download={order.originalFileName}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C8FF00] hover:underline"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          Download raw clip
                        </a>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-200">
                    <div>{order.presetName}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                      {order.vehicleType === 'motorcycle' ? 'Bike' : 'Car or truck'} ·{' '}
                      {order.aspectRatio}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-medium">
                    <span
                      className={
                        meta.tone === 'emerald'
                          ? 'text-[#C8FF00]'
                          : meta.tone === 'amber'
                          ? 'text-amber-300'
                          : meta.tone === 'rose'
                          ? 'text-rose-400'
                          : 'text-sky-300'
                      }
                    >
                      {meta.shortLabel}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setOverrideOrder(order);
                        setOverrideError(null);
                        setOverrideUrl(order.videoUrl || '');
                        setOverrideFile(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#C8FF00]/45 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-semibold text-[#C8FF00] hover:bg-[#C8FF00] hover:text-[#050505] transition-colors cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Push Final MP4
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Manual Override Modal */}
      {overrideOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-modal-title"
        >
          <div
            onClick={() => setOverrideOrder(null)}
            className="absolute inset-0 bg-black/85 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#2a2a2e] bg-[#111113] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#222224] pb-4">
              <div>
                <p className="font-mono text-xs text-[#C8FF00]">{overrideOrder.id}</p>
                <h2
                  id="override-modal-title"
                  className="mt-1 font-display text-xl font-bold text-white"
                >
                  Manual Override Upload
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOverrideOrder(null)}
                aria-label="Close override dialog"
                className="rounded border border-[#2a2a2e] p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleOverrideSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="override-mp4-file"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Upload rendered .mp4 / .mov / .webm file
                </label>
                <input
                  id="override-mp4-file"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => setOverrideFile(e.target.files?.[0] || null)}
                  className="mt-1.5 block w-full text-xs text-zinc-300 file:mr-3 file:rounded file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-zinc-100 hover:file:bg-white/20"
                />
              </div>

              <div className="text-center font-mono text-[11px] text-zinc-500">OR</div>

              <div>
                <label
                  htmlFor="override-video-url"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Paste direct video URL (https://...)
                </label>
                <input
                  id="override-video-url"
                  type="url"
                  placeholder="https://cdn.example.com/render-4k.mp4"
                  value={overrideUrl}
                  onChange={(e) => setOverrideUrl(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#2c2c30] bg-[#050505] px-3 py-2 text-sm text-zinc-100 focus:border-[#C8FF00] focus:outline-none"
                />
              </div>

              {overrideError && (
                <p role="alert" className="text-xs text-rose-400">
                  {overrideError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOverrideOrder(null)}
                  className="rounded-md border border-[#2c2c30] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={overrideSubmitting}
                  className="rounded-md bg-[#C8FF00] px-4 py-2 text-xs font-bold text-[#050505] hover:bg-[#d8ff40] disabled:opacity-60 cursor-pointer"
                >
                  {overrideSubmitting ? 'Publishing...' : 'Push Video Live'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
