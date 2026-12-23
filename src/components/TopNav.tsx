import { Zap } from 'lucide-react';

interface TopNavProps {
  credits: number;
  activePath: string;
  onNavigate: (path: string) => void;
  onOpenLogin: () => void;
  onOpenSignUp: () => void;
}

export function TopNav({
  credits,
  activePath,
  onNavigate,
  onOpenLogin,
  onOpenSignUp,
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
    <header className="sticky top-0 z-40 border-b border-[#222224] bg-[#050505]/92 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="font-display text-sm font-extrabold tracking-tight text-chrome whitespace-nowrap shrink-0 sm:text-base"
        >
          NEXTWALLSTREET
        </a>

        {/* Zone 2: Clean Typography Nav Links (Admin route strictly hidden) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <a
            href="/#studio"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('studio');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Studio
          </a>
          <a
            href="/#scenes"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('scenes');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Scenes
          </a>
          <a
            href="/#showcase"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('showcase');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Showcase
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

        {/* Zone 3: Credit Indicator + Auth Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSignUp}
            title="Active credit balance"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#222224] bg-[#111113] px-3 py-1.5 font-mono text-[11px] font-medium text-zinc-200 hover:border-[#C8FF00]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <Zap className="h-3 w-3 text-[#C8FF00]" aria-hidden="true" />
            <span>
              {credits} {credits === 1 ? 'Credit' : 'Credits'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenLogin}
            className="hidden sm:inline-flex items-center justify-center rounded-md border border-[#2a2a2e] bg-transparent px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-200 hover:border-white/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Log In
          </button>

          <button
            type="button"
            onClick={onOpenSignUp}
            className="inline-flex items-center justify-center rounded-md bg-[#C8FF00] px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-[#050505] hover:bg-[#d8ff40] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign Up
          </button>
        </div>
      </div>
    </header>
  );
}
