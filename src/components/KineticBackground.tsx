export function KineticBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050505]"
    >
      <div className="kinetic-grid-pattern absolute inset-0 opacity-60" />
      <div className="absolute -top-44 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-[#C8FF00]/[0.035] blur-[140px]" />
    </div>
  );
}
