import { useCallback, useEffect, useRef, useState } from 'react';

// Web Speech API is unprefixed in Chromium; Safari still uses the webkit prefix.
type SR = typeof globalThis extends { SpeechRecognition: infer T } ? T : any;

function getRecognitionCtor(): SR | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface VoiceCommandHandlers {
  onLayer?: (index: 0 | 1 | 2) => void;
  onDispatch?: (transcriptWithoutKeyword?: string) => void;
  onReset?: () => void;
  onPause?: () => void;
  onResume?: () => void;
}

interface Options extends VoiceCommandHandlers {
  lang?: string; // default 'es-ES'
}

type MatchedCommand =
  | { kind: 'layer'; layer: 0 | 1 | 2 }
  | { kind: 'dispatch'; payload?: string }
  | { kind: 'reset' }
  | { kind: 'pause' }
  | { kind: 'resume' };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

/**
 * Parse a raw transcript into one of the cockpit commands.
 * Recognizes ES + EN synonyms.
 */
export function parseVoiceCommand(raw: string): MatchedCommand | null {
  const t = norm(raw);
  if (!t) return null;

  // Layer switching — "capa 1|2|3", "layer 1|2|3", "router|pipeline|telemetria"
  const layerMatch = t.match(/\b(?:capa|layer|nivel)\s*(uno|dos|tres|1|2|3|one|two|three)\b/);
  if (layerMatch) {
    const w = layerMatch[1];
    const idx =
      w === '1' || w === 'uno' || w === 'one'
        ? 0
        : w === '2' || w === 'dos' || w === 'two'
          ? 1
          : 2;
    return { kind: 'layer', layer: idx as 0 | 1 | 2 };
  }
  if (/\b(router|enrutador|agentes|agents)\b/.test(t)) return { kind: 'layer', layer: 0 };
  if (/\b(pipeline|tuberia|ejecucion|execution)\b/.test(t)) return { kind: 'layer', layer: 1 };
  if (/\b(telemetria|telemetry|senal|signal)\b/.test(t)) return { kind: 'layer', layer: 2 };

  // Pause / resume
  if (/\b(pausa|pausar|pause|detener|stop|halt)\b/.test(t)) return { kind: 'pause' };
  if (/\b(continua|continuar|continue|reanudar|resume|play)\b/.test(t)) return { kind: 'resume' };

  // Reset
  if (/\b(reset|reinicia|reiniciar|limpiar|clear)\b/.test(t)) return { kind: 'reset' };

  // Dispatch — "iniciar router", "dispatch", "enviar", "run"
  const dispatchMatch = t.match(
    /\b(?:iniciar(?:\s+router)?|dispatch|enviar|ejecutar|arranca|run|go|launch)\b\s*(.*)/,
  );
  if (dispatchMatch) {
    const payload = dispatchMatch[1]?.trim();
    return { kind: 'dispatch', payload: payload || undefined };
  }

  return null;
}

export function useVoiceCommands(opts: Options) {
  const { lang = 'es-ES', ...handlers } = opts;
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const [supported] = useState<boolean>(() => !!getRecognitionCtor());
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastCommand, setLastCommand] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<any>(null);
  const wantOnRef = useRef(false);

  const applyCommand = useCallback((cmd: MatchedCommand) => {
    const h = handlersRef.current;
    switch (cmd.kind) {
      case 'layer':
        h.onLayer?.(cmd.layer);
        setLastCommand(`layer ${cmd.layer + 1}`);
        break;
      case 'dispatch':
        h.onDispatch?.(cmd.payload);
        setLastCommand(cmd.payload ? `dispatch: ${cmd.payload}` : 'dispatch');
        break;
      case 'reset':
        h.onReset?.();
        setLastCommand('reset');
        break;
      case 'pause':
        h.onPause?.();
        setLastCommand('pause');
        break;
      case 'resume':
        h.onResume?.();
        setLastCommand('resume');
        break;
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setError('Speech recognition not supported in this browser.');
      return;
    }
    if (recRef.current) return;
    const rec = new (Ctor as any)();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;

    rec.onresult = (ev: any) => {
      let interim = '';
      let final = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      setTranscript(final || interim);
      if (final) {
        const cmd = parseVoiceCommand(final);
        if (cmd) applyCommand(cmd);
      }
    };
    rec.onerror = (ev: any) => {
      setError(ev.error ?? 'recognition error');
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        wantOnRef.current = false;
        setListening(false);
      }
    };
    rec.onend = () => {
      // Auto-restart while the user still wants the mic on (mobile browsers auto-stop).
      if (wantOnRef.current) {
        try {
          rec.start();
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    recRef.current = rec;
    wantOnRef.current = true;
    try {
      rec.start();
      setError(null);
      setListening(true);
    } catch (e: any) {
      setError(e?.message ?? 'failed to start');
    }
  }, [applyCommand, lang]);

  const stop = useCallback(() => {
    wantOnRef.current = false;
    const r = recRef.current;
    recRef.current = null;
    if (r) {
      try {
        r.stop();
      } catch {
        /* noop */
      }
    }
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  useEffect(() => () => stop(), [stop]);

  return { supported, listening, transcript, lastCommand, error, start, stop, toggle };
}
