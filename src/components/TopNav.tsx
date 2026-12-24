import { ChevronDown, Zap } from 'lucide-react';
import type { LocalUserProfile } from './AuthModal';
import { ChromeText } from './ChromeText';
import { PoolAvatar } from './PoolAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface TopNavProps {
  credits: number;
  activePath: string;
  account: LocalUserProfile | null;
  onNavigate: (path: string) => void;
  onOpenLogin: () => void;
  onOpenSignUp: () => void;
  onOpenProfile: () => void;
  onOpenCredits: () => void;
}

export function TopNav({
  credits,
  activePath,
  account,
  onNavigate,
  onOpenLogin,
  onOpenSignUp,
  onOpenProfile,
  onOpenCredits,
}: TopNavProps) {
  const scrollToSection = (sectionId: string) => {
    if (activePath !== '/') {
      onNavigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 90);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1c1c1f] bg-[#050505]/92 backdrop-blur-xl">
      <div className="mx-auto flex min-h-14 max-w-[1400px] items-center justify-between gap-2 px-3 py-1.5 sm:min-h-[68px] sm:gap-6 sm:px-6 lg:px-8">
        {/* Left: Brand Wordmark + Nav Links */}
        <div className="flex items-center gap-8 min-w-0">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex min-w-0 flex-col items-start justify-center whitespace-nowrap sm:shrink-0"
          >
            <span className="inline-flex max-w-full items-center text-[13px] min-[400px]:text-[15px] sm:text-[22px] lg:text-[25px]">
              <ChromeText
                text="NEXTWALLSTREET"
                chromeWeight="nav"
                withGlint
                stretchX={1.24}
                stretchY={0.85}
                letterSpacing={2.8}
                wordSpacing={0}
                fontSize={50}
                viewBoxWidth={1020}
                viewBoxHeight={76}
                glintX={18}
                glintY={24}
                glintScale={0.86}
              />
            </span>
            <span className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate font-['Montserrat',var(--font-sans)] text-[6px] font-medium uppercase tracking-[0.06em] min-[400px]:text-[7px] sm:gap-1.5 sm:text-[8.5px] sm:tracking-[0.14em] lg:text-[9px] lg:tracking-[0.16em]">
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
                className="h-[13px] w-auto shrink-0 object-contain min-[400px]:h-[14px] sm:h-[16px] lg:h-[18px] drop-shadow-[0_0_5px_rgba(245,200,76,0.4)]"
              />
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-[13px] font-medium text-zinc-400"
          >
            <a
              href="/#places-to-ride"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('places-to-ride');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Explore
            </a>
            <a
              href="/#tools"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('tools');
              }}
              className="inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Video</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </a>
            <a
              href="/#showcase"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('showcase');
              }}
              className="inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Image</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </a>
            <a
              href="/#pricing"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('pricing');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
          </nav>
        </div>

        {/* Right: Credit Balance + Install App (PWA) + Auth Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenCredits}
            title="Active credit balance"
            aria-label={`${credits} ${credits === 1 ? 'Credit' : 'Credits'}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#222224] bg-[#111113] px-2 py-1.5 font-mono text-[10px] font-medium text-zinc-200 hover:border-[#C8FF00]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums sm:gap-1.5 sm:px-3 sm:text-[11px]"
          >
            <Zap className="h-3 w-3 text-[#C8FF00]" aria-hidden="true" />
            <span className="sm:hidden">{credits} Cr</span>
            <span className="hidden sm:inline">
              {credits} {credits === 1 ? 'Credit' : 'Credits'}
            </span>
          </button>

          {account ? (
            <button
              type="button"
              onClick={onOpenProfile}
              title={`Profile: ${account.name}`}
              aria-label={`Open profile for ${account.name}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2a2a30] bg-[#111113] py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-white hover:border-[#C8FF00]/65 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:gap-2 sm:py-1 sm:pl-1 sm:pr-3"
            >
              <PoolAvatar avatarId={account.avatarId} className="h-6 w-6 sm:h-7 sm:w-7" />
              <span className="max-w-[68px] truncate sm:max-w-[110px]">
                {account.name.split(' ')[0]}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="hidden sm:inline-flex items-center justify-center rounded-md border border-[#2a2a2e] bg-transparent px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-200 hover:border-white/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>

              <button
                type="button"
                onClick={onOpenSignUp}
                className="btn-lime-glow inline-flex items-center justify-center rounded-[8px] px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#050505] transition-all whitespace-nowrap shrink-0 cursor-pointer sm:px-4 sm:py-2 sm:text-[11px]"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
