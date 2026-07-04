import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, RefreshCw, Layers, Mic, MicOff, Pause, Play } from 'lucide-react';
import { useAgentRouter } from './useAgentRouter';
import { useVoiceCommands } from './useVoiceCommands';
import { AgentRouterLayer } from './AgentRouterLayer';
import { PipelineLayer } from './PipelineLayer';
import { TelemetryLayer } from './TelemetryLayer';

type LayerKey = 0 | 1 | 2;

const LAYERS = [
  { key: 0 as LayerKey, label: 'ROUTER' },
  { key: 1 as LayerKey, label: 'PIPELINE' },
  { key: 2 as LayerKey, label: 'TELEMETRY' },
];

// depth-based transform for the 3-layer stack
function layerTransform(index: number, active: number) {
  const delta = index - active;
  // farther layers slide back in Z and up/down slightly, active layer sits centered
  const z = delta === 0 ? 0 : -320 - Math.abs(delta) * 60;
  const y = delta * -40;
  const rotX = delta * -8;
  const opacity = delta === 0 ? 1 : 0.35;
  const scale = delta === 0 ? 1 : 0.92;
  return {
    transform: `translate3d(0, ${y}px, ${z}px) rotateX(${rotX}deg) scale(${scale})`,
    opacity,
    pointerEvents: delta === 0 ? ('auto' as const) : ('none' as const),
    filter: delta === 0 ? 'none' : `blur(${Math.abs(delta) * 1.5}px)`,
    zIndex: 10 - Math.abs(delta),
  };
}

export const CockpitStage = () => {
  const { agents, state, route, reset, pause, resume } = useAgentRouter();
  const [active, setActive] = useState<LayerKey>(0);
  const [prompt, setPrompt] = useState('');

  // auto-advance layers as the simulation progresses (only when not paused)
  useEffect(() => {
    if (state.paused) return;
    if (state.stage === 'routing' || state.stage === 'executing') setActive(1);
    else if (state.stage === 'streaming' || state.stage === 'done') setActive(2);
  }, [state.stage, state.paused]);

  const submit = useCallback(
    (override?: string) => {
      const text = (override ?? prompt).trim();
      if (!text || state.stage === 'streaming' || state.stage === 'executing') return;
      if (override) setPrompt(text);
      setActive(0);
      void route(text);
    },
    [prompt, route, state.stage],
  );

  const onPick = (agentId: string) => {
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return;
    setPrompt(`Route to ${agent.name}: ${agent.tasks[0] ?? 'run standard mission'}`);
  };

  const voice = useVoiceCommands({
    onLayer: idx => setActive(idx),
    onDispatch: payload => submit(payload && payload.length > 2 ? payload : undefined),
    onReset: reset,
    onPause: pause,
    onResume: resume,
  });

  return (
    <div className="h-full w-full flex flex-col gap-4">
      {/* Console */}
      <div className="rounded-xl border border-cyan-400/25 bg-black/50 backdrop-blur-xl p-3 flex items-center gap-3 shadow-[0_0_40px_rgba(34,211,238,0.15)]">
        <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-400/10 border border-cyan-400/30">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] font-mono text-cyan-200 tracking-widest">EQ_COCKPIT</span>
        </div>
        <input
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submit()}
          placeholder="Describe a mission — the router will pick an agent…"
          className="flex-1 bg-transparent outline-none text-sm text-white/90 placeholder:text-white/30 font-mono"
        />
        {state.stage !== 'idle' && state.stage !== 'done' && (
          <button
            onClick={() => (state.paused ? resume() : pause())}
            className="p-2 rounded-md border border-white/10 hover:border-cyan-400/40 text-white/70 hover:text-cyan-200 transition"
            title={state.paused ? 'Resume' : 'Pause'}
          >
            {state.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        )}
        <button
          onClick={voice.toggle}
          disabled={!voice.supported}
          title={
            voice.supported
              ? voice.listening
                ? 'Voice ON — “capa 2”, “pausa”, “dispatch …”'
                : 'Enable voice commands'
              : 'Voice recognition not supported in this browser'
          }
          className="p-2 rounded-md border transition disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            borderColor: voice.listening ? 'rgba(52,211,153,0.6)' : 'rgba(255,255,255,0.1)',
            background: voice.listening ? 'rgba(52,211,153,0.12)' : 'transparent',
            color: voice.listening ? '#6ee7b7' : 'rgba(255,255,255,0.6)',
            boxShadow: voice.listening ? '0 0 16px rgba(52,211,153,0.4)' : 'none',
          }}
        >
          {voice.listening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={reset}
          className="p-2 rounded-md border border-white/10 hover:border-cyan-400/40 text-white/60 hover:text-cyan-200 transition"
          title="Reset"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => submit()}
          className="px-3 py-1.5 rounded-md border border-cyan-400/50 bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-100 text-xs font-display tracking-widest flex items-center gap-1.5 shadow-[0_0_16px_rgba(34,211,238,0.35)]"
        >
          <Send className="w-3.5 h-3.5" />
          DISPATCH
        </button>
      </div>

      {/* Voice command status strip */}
      {voice.supported && (voice.listening || voice.lastCommand || voice.error) && (
        <div className="flex items-center gap-3 px-3 py-1.5 rounded-md border border-emerald-400/20 bg-emerald-400/[0.04] text-[10px] font-mono">
          <span className="text-emerald-300 tracking-widest">
            {voice.listening ? '● VOICE LIVE' : '○ VOICE IDLE'}
          </span>
          {voice.transcript && (
            <span className="text-white/60 truncate">“{voice.transcript}”</span>
          )}
          {voice.lastCommand && (
            <span className="ml-auto text-cyan-300/80">→ {voice.lastCommand}</span>
          )}
          {voice.error && <span className="ml-auto text-rose-300/80">! {voice.error}</span>}
        </div>
      )}

      {/* Layer selector */}
      <div className="flex items-center gap-2">
        <Layers className="w-3.5 h-3.5 text-cyan-300/70" />
        {LAYERS.map(l => (
          <button
            key={l.key}
            onClick={() => setActive(l.key)}
            className="text-[10px] font-display tracking-[0.25em] px-3 py-1 rounded-md border transition"
            style={{
              borderColor: active === l.key ? 'rgba(34,211,238,0.7)' : 'rgba(255,255,255,0.1)',
              color: active === l.key ? '#a5f3fc' : 'rgba(255,255,255,0.5)',
              background: active === l.key ? 'rgba(34,211,238,0.1)' : 'transparent',
              boxShadow: active === l.key ? '0 0 16px rgba(34,211,238,0.3)' : 'none',
            }}
          >
            L0{l.key + 1} · {l.label}
          </button>
        ))}
      </div>

      {/* 3D stage */}
      <div
        className="relative flex-1 rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-black/60 via-slate-950/40 to-black/60 overflow-hidden"
        style={{ perspective: '1600px', perspectiveOrigin: '50% 40%' }}
      >
        {/* grid backdrop */}
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(rgba(34,211,238,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.08) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)',
          }}
        />

        <div
          className="absolute inset-0"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <AnimatePresence>
            {LAYERS.map(l => {
              const style = layerTransform(l.key, active);
              return (
                <motion.div
                  key={l.key}
                  className="absolute inset-4 rounded-xl border border-cyan-400/20 bg-black/40 backdrop-blur-xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.6),0_0_30px_rgba(34,211,238,0.15)]"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: style.opacity,
                    filter: style.filter,
                  }}
                  transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                  style={{
                    transform: style.transform,
                    pointerEvents: style.pointerEvents,
                    zIndex: style.zIndex,
                    transformStyle: 'preserve-3d',
                    willChange: 'transform, opacity',
                  }}
                >
                  {l.key === 0 && (
                    <AgentRouterLayer agents={agents} state={state} onPick={onPick} />
                  )}
                  {l.key === 1 && <PipelineLayer state={state} />}
                  {l.key === 2 && <TelemetryLayer state={state} />}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
