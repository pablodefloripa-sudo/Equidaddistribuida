import { motion } from 'framer-motion';
import { Radar, Sparkles } from 'lucide-react';
import type { Agent, RouteScore, RouterState } from './useAgentRouter';

interface Props {
  agents: Agent[];
  state: RouterState;
  onPick: (agentId: string) => void;
}

export const AgentRouterLayer = ({ agents, state, onPick }: Props) => {
  const scoreMap = new Map(state.scores.map(s => [s.agent.id, s]));
  const selectedId = state.selected?.agent.id;

  return (
    <div className="h-full w-full flex flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
        <Radar className="w-5 h-5 text-cyan-300" />
        <div>
          <h2 className="font-display text-sm tracking-[0.3em] text-cyan-200/90">
            AGENT ROUTER · LAYER 01
          </h2>
          <p className="text-[11px] text-cyan-100/40 tracking-wider">
            {agents.length} agents online · scoring against live prompt vector
          </p>
        </div>
      </header>

      <div className="grid grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 overflow-y-auto pr-1 scrollbar-thin">
        {agents.map((agent, i) => {
          const s: RouteScore | undefined = scoreMap.get(agent.id);
          const isSelected = agent.id === selectedId;
          const intensity = s ? Math.min(1, s.score / 12) : 0;
          return (
            <motion.button
              key={agent.id}
              onClick={() => onPick(agent.id)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.008 }}
              className="group relative aspect-square rounded-lg border text-left overflow-hidden"
              style={{
                borderColor: isSelected
                  ? 'rgba(34,211,238,0.9)'
                  : `rgba(34,211,238,${0.12 + intensity * 0.5})`,
                background: `linear-gradient(135deg, rgba(255,255,255,0.03), rgba(34,211,238,${0.03 + intensity * 0.12}))`,
                boxShadow: isSelected
                  ? '0 0 24px rgba(34,211,238,0.55), inset 0 0 12px rgba(34,211,238,0.15)'
                  : intensity > 0.1
                    ? `0 0 ${8 + intensity * 20}px rgba(34,211,238,${intensity * 0.4})`
                    : 'none',
              }}
            >
              <div className="absolute inset-0 backdrop-blur-sm" />
              <div className="relative h-full flex flex-col justify-between p-2">
                <div className="flex items-start justify-between">
                  <span className="text-[9px] font-mono text-cyan-200/60 tracking-wider">
                    {agent.id.toUpperCase()}
                  </span>
                  {isSelected && <Sparkles className="w-3 h-3 text-cyan-300 animate-pulse" />}
                </div>
                <div>
                  <p className="text-[10px] font-display text-white/90 leading-tight line-clamp-2">
                    {agent.name}
                  </p>
                  {s && (
                    <div className="mt-1 h-0.5 w-full bg-white/5 rounded overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, s.score * 10)}%` }}
                        transition={{ duration: 0.4 }}
                        className="h-full bg-cyan-300"
                      />
                    </div>
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
