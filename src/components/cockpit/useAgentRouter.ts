import { useCallback, useMemo, useRef, useState } from 'react';
import agentsData from '@/data/agentsData.json';

export type Agent = {
  id: string;
  name: string;
  engine: string;
  tasks: string[];
  keywords: string[];
};

export type RouteScore = { agent: Agent; score: number; reasons: string[] };

export type PipelineStage =
  | 'idle'
  | 'parsing'
  | 'scoring'
  | 'routing'
  | 'executing'
  | 'streaming'
  | 'done';

export interface RouterState {
  prompt: string;
  stage: PipelineStage;
  scores: RouteScore[];
  selected: RouteScore | null;
  latencyMs: number;
  tokensOut: number;
  logs: string[];
  paused: boolean;
}

const STOP = new Set([
  'the','a','an','and','or','of','to','for','in','on','with','my','your','is','are','be','me',
  'el','la','los','las','de','del','y','o','para','con','en','mi','tu','un','una','sobre','que',
]);

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w));
}

function normalizeAgents(): Agent[] {
  const raw = (agentsData as any).equity_labs_v1 as any[];
  return raw.map(a => {
    const tasks: string[] = [
      ...(a.tasks?.en ?? []),
      ...(a.tasks?.es ?? []),
    ];
    const nameEn: string = a.name?.en ?? a.id;
    const keywords = Array.from(
      new Set([
        ...tokenize(nameEn),
        ...tasks.flatMap(t => tokenize(t)),
      ]),
    );
    return {
      id: a.id,
      name: nameEn,
      engine: a.engines?.pro ?? a.engines?.free ?? 'auto',
      tasks: (a.tasks?.en as string[]) ?? [],
      keywords,
    };
  });
}

function delay(ms: number) {
  return new Promise<void>(res => setTimeout(res, ms));
}

const INITIAL: RouterState = {
  prompt: '',
  stage: 'idle',
  scores: [],
  selected: null,
  latencyMs: 0,
  tokensOut: 0,
  logs: [],
  paused: false,
};

export function useAgentRouter() {
  const agents = useMemo(normalizeAgents, []);
  const [state, setState] = useState<RouterState>(INITIAL);
  const runId = useRef(0);
  // pause gate — while paused, `pauseWait()` blocks on this promise.
  const pausedRef = useRef(false);
  const resumeResolverRef = useRef<(() => void) | null>(null);

  const pauseWait = useCallback(() => {
    if (!pausedRef.current) return Promise.resolve();
    return new Promise<void>(res => {
      resumeResolverRef.current = res;
    });
  }, []);

  const log = useCallback((line: string) => {
    setState(s => ({ ...s, logs: [...s.logs.slice(-40), line] }));
  }, []);

  const route = useCallback(
    async (prompt: string) => {
      const myRun = ++runId.current;
      const started = performance.now();
      setState({
        ...INITIAL,
        prompt,
        stage: 'parsing',
        logs: [`▸ intake “${prompt.slice(0, 60)}${prompt.length > 60 ? '…' : ''}”`],
      });

      await delay(280);
      await pauseWait();
      if (runId.current !== myRun) return;

      const tokens = tokenize(prompt);
      log(`▸ tokens[${tokens.length}]: ${tokens.slice(0, 8).join(' · ') || '—'}`);

      setState(s => ({ ...s, stage: 'scoring' }));
      await delay(320);
      await pauseWait();
      if (runId.current !== myRun) return;

      const tokenSet = new Set(tokens);
      const scores: RouteScore[] = agents
        .map(agent => {
          const hits: string[] = [];
          let score = 0;
          for (const t of tokenSet) {
            if (agent.keywords.includes(t)) {
              score += 3;
              hits.push(t);
            }
          }
          score += Math.random() * 0.8;
          return { agent, score, reasons: hits };
        })
        .sort((a, b) => b.score - a.score);

      const top = scores.slice(0, 6);
      const selected = top[0];
      log(`▸ top match → ${selected.agent.name} (score ${selected.score.toFixed(2)})`);

      setState(s => ({ ...s, stage: 'routing', scores: top, selected }));
      await delay(360);
      await pauseWait();
      if (runId.current !== myRun) return;

      setState(s => ({ ...s, stage: 'executing' }));
      log(`▸ dispatch → engine ${selected.agent.engine}`);
      await delay(420);
      await pauseWait();
      if (runId.current !== myRun) return;

      setState(s => ({ ...s, stage: 'streaming' }));
      const totalTokens = 120 + Math.floor(Math.random() * 220);
      const chunks = 8;
      for (let i = 1; i <= chunks; i++) {
        await delay(90);
        await pauseWait();
        if (runId.current !== myRun) return;
        setState(s => ({ ...s, tokensOut: Math.round((totalTokens * i) / chunks) }));
      }
      log(`▸ stream complete · ${totalTokens} tokens`);

      const latencyMs = Math.round(performance.now() - started);
      setState(s => ({ ...s, stage: 'done', latencyMs }));
    },
    [agents, log, pauseWait],
  );

  const pause = useCallback(() => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    setState(s => ({ ...s, paused: true, logs: [...s.logs.slice(-40), '⏸ paused'] }));
  }, []);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    const r = resumeResolverRef.current;
    resumeResolverRef.current = null;
    setState(s => ({ ...s, paused: false, logs: [...s.logs.slice(-40), '▶ resumed'] }));
    r?.();
  }, []);

  const reset = useCallback(() => {
    runId.current++;
    pausedRef.current = false;
    resumeResolverRef.current?.();
    resumeResolverRef.current = null;
    setState(INITIAL);
  }, []);

  return { agents, state, route, reset, pause, resume };
}

