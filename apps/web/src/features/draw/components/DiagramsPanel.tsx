import { useCallback, useEffect, useState } from 'react';
import { Cloud, CopyPlus, FilePlus, RefreshCw, Trash, X } from 'lucide-react';
import type { DrawingSummaryDto } from '@atlas/shared';
import { api } from '../../../api/client';
import { drawingsApi } from '../cloud';
import type { DrawElement } from '../types';
import type { useCloudSync } from '../useCloudSync';
import { useDrawStore } from '../useDrawStore';

interface DiagramsPanelProps {
  onClose: () => void;
  sync: ReturnType<typeof useCloudSync>;
}

function timeAgo(ms: number): string {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(ms).toLocaleDateString();
}

/** The diagram library: diagrams in this browser, and (signed in) those saved to the account. */
export function DiagramsPanel({ onClose, sync }: DiagramsPanelProps) {
  const docs = useDrawStore((s) => s.docs);
  const activeDocId = useDrawStore((s) => s.activeDocId);
  const newDiagram = useDrawStore((s) => s.newDiagram);
  const openDoc = useDrawStore((s) => s.openDoc);
  const deleteDoc = useDrawStore((s) => s.deleteDoc);
  const duplicateDoc = useDrawStore((s) => s.duplicateDoc);
  const openCloudDrawing = useDrawStore((s) => s.openCloudDrawing);

  const [cloud, setCloud] = useState<DrawingSummaryDto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!sync.signedIn) return;
    setLoading(true);
    setError(null);
    try {
      setCloud(await drawingsApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your drawings');
    } finally {
      setLoading(false);
    }
  }, [sync.signedIn]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sorted = [...docs].sort((a, b) => b.updatedAt - a.updatedAt);
  const linked = new Set(docs.map((d) => d.cloudId).filter(Boolean));
  const accountOnly = (cloud ?? []).filter((c) => !linked.has(c.id));

  const openFromAccount = async (id: string) => {
    setOpening(id);
    setError(null);
    try {
      const full = await drawingsApi.get(id);
      openCloudDrawing({ ...full, elements: full.elements as unknown as DrawElement[] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open the drawing');
    } finally {
      setOpening(null);
    }
  };

  const remove = async (id: string) => {
    const doc = docs.find((d) => d.id === id);
    if (!doc) return;
    const inAccount = Boolean(doc.cloudId && sync.signedIn);
    const message = inAccount
      ? `Delete “${doc.title}”? It is also saved to your account and will be removed there too. This cannot be undone.`
      : `Delete “${doc.title}” from this browser? This cannot be undone.`;
    if (!window.confirm(message)) return;
    if (inAccount && doc.cloudId) {
      try {
        await drawingsApi.remove(doc.cloudId);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not delete it from your account');
        return;
      }
      setCloud((list) => list?.filter((c) => c.id !== doc.cloudId) ?? list);
    }
    deleteDoc(id);
  };

  return (
    <aside className="dw-panel dw-side" aria-label="Diagrams">
      <div className="dw-panel-head">
        <span>Diagrams</span>
        <button type="button" className="dw-icon-btn" onClick={onClose} aria-label="Close diagrams">
          <X size={16} />
        </button>
      </div>
      <button type="button" className="btn btn-primary btn-sm dw-new" onClick={() => newDiagram()}>
        <FilePlus size={15} aria-hidden="true" />
        New Diagram
      </button>

      <div className="dw-scroll">
        <section className="dw-section">
          <h3>{sync.signedIn ? 'Open recently' : 'In this browser'}</h3>
          <ul className="dw-doc-list">
            {sorted.map((d) => (
              <li key={d.id}>
                <div className={`dw-doc${d.id === activeDocId ? ' is-active' : ''}`}>
                  <button type="button" className="dw-doc-open" onClick={() => openDoc(d.id)} aria-current={d.id === activeDocId || undefined}>
                    <span className="dw-doc-title">{d.title || 'Untitled diagram'}</span>
                    <span className="dw-doc-meta">
                      {d.cloudId && sync.signedIn && <Cloud size={12} aria-label="Saved to account" />}
                      {d.elements.length} shapes · {timeAgo(d.updatedAt)}
                    </span>
                  </button>
                  <button type="button" className="dw-icon-btn" onClick={() => duplicateDoc(d.id)} aria-label={`Duplicate ${d.title}`} title="Duplicate">
                    <CopyPlus size={15} />
                  </button>
                  <button type="button" className="dw-icon-btn is-danger" onClick={() => void remove(d.id)} aria-label={`Delete ${d.title}`} title="Delete">
                    <Trash size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {sync.signedIn ? (
          <section className="dw-section">
            <h3 className="dw-section-row">
              In your account
              <button type="button" className="dw-icon-btn" onClick={() => void refresh()} aria-label="Refresh" title="Refresh" disabled={loading}>
                <RefreshCw size={14} className={loading ? 'dw-spin' : undefined} />
              </button>
            </h3>
            {error && <p className="dw-hint is-bad">{error}</p>}
            {cloud && accountOnly.length === 0 && !error && (
              <p className="dw-hint">Everything saved to your account is already in the list above.</p>
            )}
            <ul className="dw-doc-list">
              {accountOnly.map((c) => (
                <li key={c.id}>
                  <div className="dw-doc">
                    <button type="button" className="dw-doc-open" onClick={() => void openFromAccount(c.id)} disabled={opening === c.id}>
                      <span className="dw-doc-title">{c.title}</span>
                      <span className="dw-doc-meta">
                        <Cloud size={12} aria-hidden="true" />
                        {c.elementCount} shapes · {timeAgo(Date.parse(c.updatedAt))}
                      </span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="dw-section">
            <p className="dw-hint">
              Diagrams are kept in this browser. Sign in to save them to your account and open them on any device.
            </p>
            <a className="btn btn-outline btn-sm" href={api.auth.getGoogleLoginUrl()}>
              Sign In with Google
            </a>
          </section>
        )}
      </div>
    </aside>
  );
}
