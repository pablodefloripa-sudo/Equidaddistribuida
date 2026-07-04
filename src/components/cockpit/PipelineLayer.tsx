import { motion } from 'framer-motion';
import { GitBranch, ChevronRight } from 'lucide-react';
import type { PipelineStage, RouterState } from './useAgentRouter';

const STAGES: { key: PipelineStage; label: string }[] = [
  { key: 'parsing', label: 'PARSE' },
  { key: 'scoring', label: 'SCORE' },
  { key: 'routing', label: 'ROUTE' },
  { key: 'executing', label: 'DISPATCH' },
  { key: 'streaming', label: 'STREAM' },
  { key: 'done', label: 'DONE' },
];

const ORDER: PipelineStage[] = ['idle', 'parsing', 'scoring', 'routing', 'executing', 'streaming', 'done'];

interface Props {
  state: RouterState;
}

export const PipelineLayer = ({ state }: Props) => {
  const currentIdx = ORDER.indexOf(state.stage);

  return (
    <div className="h-full w-full flex flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
        <GitBranch className="w-5 h-5 text-cyan-300" />
        <div>
          <h2 className="font-display text-sm tracking-[0.3em] text-cyan-200/90">
            EXECUTION PIPELINE · LAYER 02
          </h2>
          <p className="text-[11px] text-cyan-100/40 tracking-wider">
            {state.selected
              ? `${state.selected.agent.name} · ${state.selected.agent.engine}`
              : 'awaiting dispatch'}
          </p>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-4xl grid grid-cols-6 gap-2">
          {STAGES.map((s, i) => {
            const stageIdx = ORDER.indexOf(s.key);
            const isActive = stageIdx === currentIdx;
            const isDone = currentIdx > stageIdx;
            return (
              <div key={s.key} className="flex items-center">
                <motion.div
                  animate={{
                    opacity: isActive || isDone ? 1 : 0.35,
                    scale: isActive ? 1.05 : 1,
                  }}
                  className="flex-1 rounded-lg border px-2 py-3 text-center relative overflow-hidden"
                  style={{
                    borderColor: isActive
                      ? 'rgba(34,211,238,0.8)'
                      : isDone
                        ? 'rgba(34,211,238,0.35)'
                        : 'rgba(255,255,255,0.08)',
                    background: isActive
                      ? 'linear-gradient(135deg, rgba(34,211,238,0.15), rgba(34,211,238,0.03))'
                      : 'rgba(255,255,255,0.02)',
                    boxShadow: isActive ? '0 0 24px rgba(34,211,238,0.4)' : 'none',
                  }}
                >
                  {isActive && (
                    <motion.div
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-cyan-300"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.6, repeat: Infinity }}
                      style={{ originX: 0 }}
                    />
                  )}
                  <div className="text-[9px] font-mono text-cyan-200/60">STG {i + 1}</div>
                  <div className="text-[11px] font-display tracking-widest text-white/90">
                    {s.label}
                  </div>
                </motion.div>
                {i < STAGES.length - 1 && (
                  <ChevronRight
                    className="w-3 h-3 text-cyan-300/40 mx-0.5 shrink-0"
                    style={{ opacity: isDone ? 1 : 0.3 }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="LATENCY" value={state.latencyMs ? `${state.latencyMs} ms` : '—'} />
        <Stat label="TOKENS" value={state.tokensOut ? String(state.tokensOut) : '—'} />
        <Stat
          label="STATUS"
          value={state.stage.toUpperCase()}
          accent={state.stage === 'done' ? 'emerald' : 'cyan'}
        />
      </div>
    </div>
  );
};

const Stat = ({
  label,
  value,
  accent = 'cyan',
}: {
  label: string;
  value: string;
  accent?: 'cyan' | 'emerald';
}) => (
  <div
    className="rounded-lg border px-3 py-2"
    style={{
      borderColor: accent === 'emerald' ? 'rgba(52,211,153,0.35)' : 'rgba(34,211,238,0.2)',
      background: 'rgba(255,255,255,0.02)',
    }}
  >
    <div className="text-[9px] font-mono text-white/40 tracking-widest">{label}</div>
    <div
      className={`text-sm font-display tracking-wide ${
        accent === 'emerald' ? 'text-emerald-300' : 'text-cyan-200'
      }`}
    >
      {value}
    </div>
  </div>
);
