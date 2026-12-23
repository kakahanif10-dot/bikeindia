import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 z-[60] flex items-center gap-2 rounded-lg border border-amber-400/30 bg-[#1a1408]/95 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md md:bottom-4 md:left-4"
    >
      <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
      <span>Offline mode — showing cached app</span>
    </div>
  );
}
