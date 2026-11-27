import { useEffect } from 'react';
import { useStagedView } from '../store/useStagedView';
import { useAtlasStore } from '../store/useAtlasStore';

const STEP_MS = 1600;

/** Trace picker (left panel) and playback controls. */
export function TracePanel() {
  const traceId = useAtlasStore((s) => s.traceId);
  const startTrace = useAtlasStore((s) => s.startTrace);
  const stopTrace = useAtlasStore((s) => s.stopTrace);
  // Only traces that are complete in the current stage.
  const arch = useStagedView()?.arch;
  const traces = arch?.traces ?? [];
  if (traces.length === 0) return null;

  return (
    <div className="trace-panel">
      <div className="panel-title">Request traces</div>
      {traces.map((t) => {
        const on = t.id === traceId;
        return (
          <button
            key={t.id}
            className={`trace-row${on ? ' on' : ''}`}
            onClick={() => (on ? stopTrace() : startTrace(t.id))}
            title={t.description}
          >
            <span className="trace-play">{on ? '■' : '▶'}</span>
            <span>
              <span className="trace-name">{t.name}</span>
              {t.description && <span className="layer-desc">{t.description}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Step bar shown over the canvas while a trace is active. Owns the autoplay timer. */
export function TraceBar() {
  const traceId = useAtlasStore((s) => s.traceId);
  const step = useAtlasStore((s) => s.traceStep);
  const playing = useAtlasStore((s) => s.tracePlaying);
  const setStep = useAtlasStore((s) => s.setTraceStep);
  const setPlaying = useAtlasStore((s) => s.setTracePlaying);
  const stopTrace = useAtlasStore((s) => s.stopTrace);

  // Only traces that are complete in the current stage.
  const arch = useStagedView()?.arch;
  const trace = arch?.traces?.find((t) => t.id === traceId);
  const total = trace?.steps.length ?? 0;

  useEffect(() => {
    if (!playing || !trace) return;
    const id = window.setInterval(() => {
      const cur = useAtlasStore.getState().traceStep;
      if (cur >= total - 1) setPlaying(false);
      else setStep(cur + 1);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [playing, trace, total, setStep, setPlaying]);

  // The draft can lose steps while a trace is playing; never index past the end.
  const s = trace?.steps[Math.min(step, total - 1)];
  if (!trace || !s) return null;
  const label = (id: string) => arch?.nodes.find((n) => n.id === id)?.label ?? id;

  return (
    <div className="trace-bar">
      <div className="trace-bar-head">
        <b>{trace.name}</b>
        <span className="muted">
          step {step + 1} / {total}
        </span>
        <span className="trace-controls">
          <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>‹</button>
          <button onClick={() => setPlaying(!playing)}>{playing ? '❚❚' : '▶'}</button>
          <button onClick={() => setStep(Math.min(total - 1, step + 1))} disabled={step >= total - 1}>›</button>
          <button onClick={stopTrace}>×</button>
        </span>
      </div>
      <div className="trace-bar-hop">
        <b>{label(s.from)}</b> <span className="dir">→</span> <b>{label(s.to)}</b>
      </div>
      <div className="trace-bar-note">{s.note}</div>
      <div className="trace-dots">
        {trace.steps.map((_, i) => (
          <button key={i} className={i === step ? 'cur' : i < step ? 'done' : ''} onClick={() => setStep(i)} />
        ))}
      </div>
    </div>
  );
}
