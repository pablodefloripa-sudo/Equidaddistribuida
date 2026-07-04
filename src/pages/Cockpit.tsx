import { CockpitStage } from '@/components/cockpit/CockpitStage';

const Cockpit = () => {
  return (
    <div className="min-h-screen w-full bg-background text-foreground relative overflow-hidden">
      {/* ambient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 20% 10%, rgba(34,211,238,0.12), transparent 60%), radial-gradient(ellipse at 80% 90%, rgba(56,189,248,0.08), transparent 55%)',
        }}
      />
      <div className="relative z-10 h-screen p-6 flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="font-display text-2xl tracking-[0.35em] text-cyan-100">
              EQ_COCKPIT · 4K
            </h1>
            <p className="text-[11px] text-cyan-200/40 tracking-widest">
              agent router simulation · 3-layer navigation
            </p>
          </div>
          <a
            href="/"
            className="text-[10px] font-display tracking-[0.25em] px-3 py-1.5 rounded-md border border-white/10 hover:border-cyan-400/40 text-white/60 hover:text-cyan-200 transition"
          >
            ← BUNKER
          </a>
        </div>
        <div className="flex-1 min-h-0">
          <CockpitStage />
        </div>
      </div>
    </div>
  );
};

export default Cockpit;
