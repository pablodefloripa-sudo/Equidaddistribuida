import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';
import type { RouterState } from './useAgentRouter';

interface Props {
  state: RouterState;
}

export const TelemetryLayer = ({ state }: Props) => {
  const bars = 32;
  return (
    <div className="h-full w-full flex flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
        <Activity className="w-5 h-5 text-cyan-300" />
        <div>
          <h2 className="font-display text-sm tracking-[0.3em] text-cyan-200/90">
            TELEMETRY DECK · LAYER 03
          </h2>
          <p className="text-[11px] text-cyan-100/40 tracking-wider">
            live signal · router log · match matrix
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
        {/* Waveform */}
        <div className="rounded-lg border border-cyan-400/15 bg-white/[0.02] p-3 flex flex-col">
          <div className="text-[10px] font-mono text-cyan-200/60 tracking-widest mb-2">
            SIGNAL · {state.stage.toUpperCase()}
          </div>
          <div className="flex-1 flex items-end justify-between gap-[2px]">
            {Array.from({ length: bars }).map((_, i) => {
              const active = state.stage !== 'idle';
              const h = active
                ? 20 + Math.abs(Math.sin(i * 0.6 + Date.now() * 0.001)) * 60 + Math.random() * 20
                : 4;
              return (
                <motion.div
                  key={i}
                  animate={{ height: `${h}%` }}
                  transition={{ duration: 0.25 }}
                  className="flex-1 rounded-t"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(34,211,238,0.15), rgba(34,211,238,0.9))',
                    boxShadow: active ? '0 0 6px rgba(34,211,238,0.5)' : 'none',
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Log */}
        <div className="rounded-lg border border-cyan-400/15 bg-black/40 p-3 font-mono text-[11px] overflow-y-auto scrollbar-thin">
          <div className="text-cyan-200/60 mb-2 tracking-widest">// ROUTER LOG</div>
          {state.logs.length === 0 && (
            <div className="text-white/30">// idle — awaiting prompt</div>
          )}
          {state.logs.map((l, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-cyan-100/80 leading-relaxed"
            >
              {l}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Match matrix */}
      <div className="rounded-lg border border-cyan-400/15 bg-white/[0.02] p-3">
        <div className="text-[10px] font-mono text-cyan-200/60 tracking-widest mb-2">
          MATCH MATRIX · TOP 6
        </div>
        <div className="grid grid-cols-6 gap-2">
          {state.scores.length === 0 &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 rounded bg-white/[0.02] border border-white/5" />
            ))}
          {state.scores.map(s => (
            <div
              key={s.agent.id}
              className="rounded border border-cyan-400/20 bg-cyan-400/[0.04] p-1.5"
            >
              <div className="text-[9px] font-mono text-cyan-200/60">{s.agent.id}</div>
              <div className="text-[10px] text-white/80 truncate">{s.agent.name}</div>
              <div className="text-[10px] text-cyan-300 font-mono">{s.score.toFixed(1)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
