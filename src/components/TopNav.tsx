import { memo } from 'react';
import { ChevronDown, Headset, Zap } from 'lucide-react';
import type { LocalUserProfile } from './AuthModal';
import { ChromeText } from './ChromeText';
import { PoolAvatar } from './PoolAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import { openKnocketChat } from '../utils/knocket';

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

export const TopNav = memo(function TopNav({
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
    <header className="sticky top-0 z-40 border-b border-[#242429] bg-[#050505]">
      <div className="mx-auto flex h-[56px] max-w-[1400px] flex-row flex-nowrap items-center justify-between gap-2 px-2.5 sm:h-[60px] sm:gap-4 sm:px-5 lg:h-[62px] lg:gap-5 lg:px-7">
        {/* Left: Compact Original Brand Wordmark + Tagline + Desktop Nav Links */}
        <div className="flex min-w-0 flex-1 items-center gap-4 lg:gap-6 xl:gap-7">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex min-w-0 shrink flex-col items-start justify-center whitespace-nowrap"
          >
            <span className="inline-flex max-w-full items-center text-[13px] leading-none min-[390px]:text-[14px] sm:text-[18px] md:text-[20px] lg:text-[21px] xl:text-[22px]">
              <ChromeText
                text="NEXTWALLSTREET"
                chromeWeight="nav"
                withGlint
                autoFitWidth
                stretchX={0.98}
                stretchY={0.96}
                letterSpacing={1.4}
                wordSpacing={0}
                fontSize={46}
                viewBoxWidth={790}
                viewBoxHeight={68}
                glintX={16}
                glintY={18}
                glintScale={0.72}
              />
            </span>
            <span className="mt-0.5 inline-flex max-w-full items-center gap-1 whitespace-nowrap font-['Montserrat',var(--font-sans)] text-[5px] font-semibold uppercase tracking-[0.04em] min-[390px]:text-[5.5px] sm:gap-1 sm:text-[7px] sm:tracking-[0.09em] md:text-[7.5px] md:tracking-[0.11em] xl:text-[8px] xl:tracking-[0.13em]">
              <span className="bg-gradient-to-r from-[#ffffff] via-[#d8dbe2] to-[#f5f6f8] bg-clip-text text-transparent">
                Made in India
              </span>
              <span aria-hidden="true" className="text-[#e0be66]">•</span>
              <span className="bg-gradient-to-r from-[#e6e8ed] via-[#bec2cc] to-[#f0f1f4] bg-clip-text text-transparent">
                The World&apos;s #1 Culture App
              </span>
              <img
                src="/assets/gold-trophy-1.png"
                alt=""
                aria-hidden="true"
                className="h-[8px] w-auto shrink-0 object-contain min-[390px]:h-[9px] sm:h-[11px] md:h-[12px] xl:h-[13px] drop-shadow-[0_0_4px_rgba(245,200,76,0.45)]"
              />
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex shrink-0 items-center gap-4 text-[12.5px] font-medium text-zinc-300 xl:gap-5 xl:text-[13px]"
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
              <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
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
              <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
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
            <button
              type="button"
              onClick={openKnocketChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2c2c32] bg-[#111114] px-2.5 py-1 text-zinc-200 hover:border-[#C8FF00]/65 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headset className="h-3.5 w-3.5 text-[#C8FF00]" aria-hidden="true" />
              <span>Customer Service</span>
            </button>
          </nav>
        </div>

        {/* Right: Single-Row Install App (PWA) + Credit Balance + Auth Actions */}
        <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenCredits}
            title="Active credit balance"
            aria-label={`${credits} ${credits === 1 ? 'Credit' : 'Credits'}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#2c2c32] bg-[#111114] px-2 py-1.5 font-mono text-[10px] font-bold text-white hover:border-[#C8FF00]/65 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-[10.5px]"
          >
            <Zap className="h-3 w-3 text-[#C8FF00]" aria-hidden="true" />
            <span>
              {credits}
              <span className="hidden sm:inline">
                {' '}
                {credits === 1 ? 'Credit' : 'Credits'}
              </span>
            </span>
          </button>

          {account ? (
            <button
              type="button"
              onClick={onOpenProfile}
              title={`Profile: ${account.name}`}
              aria-label={`Open profile for ${account.name}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2e2e36] bg-[#111114] p-0.5 text-[11px] font-bold text-white hover:border-[#C8FF00]/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:pr-2.5"
            >
              <PoolAvatar avatarId={account.avatarId} className="h-6 w-6" />
              <span className="hidden max-w-[100px] truncate sm:inline">
                {account.name.split(' ')[0]}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center justify-center rounded-md border border-[#32323a] bg-transparent px-2 py-1.5 text-[9.5px] font-bold uppercase tracking-[0.04em] text-zinc-100 hover:border-white/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:py-1.5 sm:text-[10.5px] sm:tracking-[0.05em]"
              >
                Log In
              </button>

              <button
                type="button"
                onClick={onOpenSignUp}
                className="btn-lime-glow inline-flex items-center justify-center rounded-[6px] px-2 py-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.04em] text-[#050505] transition-all whitespace-nowrap shrink-0 cursor-pointer sm:rounded-[6px] sm:px-3.5 sm:py-1.5 sm:text-[10.5px] sm:tracking-[0.05em]"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
});
