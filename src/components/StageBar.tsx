import { useEffect } from 'react';
import { useAtlasStore } from '../store/useAtlasStore';
import { useStagedView } from '../store/useStagedView';

/** Elements where arrow keys already mean something. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Stage stepper over the canvas. Hidden for architectures without stages. */
export function StageBar() {
  const view = useStagedView();
  const setStage = useAtlasStore((s) => s.setStage);
  const stages = view?.stages ?? [];
  const index = view?.index ?? 0;
  const count = stages.length;

  useEffect(() => {
    if (count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isEditable(e.target)) return;
      if (e.key === 'ArrowRight' && index < count - 1) setStage(index + 1);
      else if (e.key === 'ArrowLeft' && index > 0) setStage(index - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, setStage]);

  if (count < 2) return null;

  return (
    <div className="stage-bar">
      <button className="stage-nav" onClick={() => setStage(index - 1)} disabled={index === 0} title="Previous stage (←)">
        ‹
      </button>
      <ol className="stage-steps">
        {stages.map((st, i) => (
          <li key={st.id} className={i === index ? 'cur' : i < index ? 'done' : ''}>
            <button onClick={() => setStage(i)} title={st.summary}>
              <span className="stage-dot" />
              <span className="stage-label">{st.label}</span>
              {st.scale && <span className="stage-scale">{st.scale}</span>}
            </button>
          </li>
        ))}
      </ol>
      <button className="stage-nav" onClick={() => setStage(index + 1)} disabled={index === count - 1} title="Next stage (→)">
        ›
      </button>
    </div>
  );
}
