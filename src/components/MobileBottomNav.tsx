import { memo } from 'react';
import { Home, LayoutGrid, Tag, User } from 'lucide-react';
import type { LocalUserProfile } from './AuthModal';
import { PoolAvatar } from './PoolAvatar';

interface MobileBottomNavProps {
  activePath: string;
  account: LocalUserProfile | null;
  onNavigate: (path: string) => void;
  onOpenLogin: () => void;
}

/**
 * Fixed mobile-only bottom navigation bar matching the reference mobile recording:
 * Explore | Tools | Pricing | Log in
 * Strictly hidden on md+ (Windows/desktop layout stays 100% untouched).
 */
export const MobileBottomNav = memo(function MobileBottomNav({
  activePath,
  account,
  onNavigate,
  onOpenLogin,
}: MobileBottomNavProps) {
  const isTools = activePath === '/tools';
  const isPricing = activePath === '/pricing';
  const isExplore = !isTools && !isPricing && activePath !== '/admin' && activePath !== '/studio';

  const tabBase =
    'flex flex-col items-center justify-center gap-1 py-2 text-[10.5px] font-medium transition-colors cursor-pointer';

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#1c1c1f] bg-[#050505] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          aria-current={isExplore ? 'page' : undefined}
          className={`${tabBase} ${
            isExplore ? 'text-[#C8FF00]' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Home className="h-[19px] w-[19px] stroke-[1.9]" aria-hidden="true" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/tools')}
          aria-current={isTools ? 'page' : undefined}
          className={`${tabBase} ${
            isTools ? 'text-[#C8FF00]' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <LayoutGrid className="h-[19px] w-[19px] stroke-[1.9]" aria-hidden="true" />
          <span>Tools</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/pricing')}
          aria-current={isPricing ? 'page' : undefined}
          className={`${tabBase} ${
            isPricing ? 'text-[#C8FF00]' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Tag className="h-[19px] w-[19px] stroke-[1.9]" aria-hidden="true" />
          <span>Pricing</span>
        </button>

        <button
          type="button"
          onClick={onOpenLogin}
          className={`${tabBase} ${
            account ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {account ? (
            <>
              <PoolAvatar avatarId={account.avatarId} className="h-[22px] w-[22px]" />
              <span className="max-w-[70px] truncate">{account.name.split(' ')[0]}</span>
            </>
          ) : (
            <>
              <User className="h-[19px] w-[19px] stroke-[1.9]" aria-hidden="true" />
              <span>Log in</span>
            </>
          )}
        </button>
      </div>
    </nav>
  );
});
