import { useCallback, useEffect, useRef, useState } from 'react';
import { useAtlasStore } from '../../store/useAtlasStore';
import { drawingsApi } from './cloud';
import { useDrawStore } from './useDrawStore';
import type { DrawElement } from './types';

export type SyncStatus = 'local' | 'saving' | 'saved' | 'error';

const SAVE_DELAY_MS = 1200;

/**
 * Keeps the open diagram in step with the account when it is linked to a saved drawing:
 * changes are sent a moment after editing stops. Unlinked diagrams stay in this browser.
 */
export function useCloudSync() {
  const user = useAtlasStore((s) => s.user);
  const activeDocId = useDrawStore((s) => s.activeDocId);
  const doc = useDrawStore((s) => s.docs.find((d) => d.id === s.activeDocId));
  const linkCloud = useDrawStore((s) => s.linkCloud);

  const [status, setStatus] = useState<SyncStatus>('local');
  const [error, setError] = useState<string | null>(null);
  /** What the account already has for the open diagram, so opening it does not save it straight back. */
  const synced = useRef<{ docId: string; title: string; elements: DrawElement[] } | null>(null);

  const cloudId = doc?.cloudId ?? null;
  const title = doc?.title ?? '';
  const elements = doc?.elements;

  // A different diagram (or a fresh link) starts from "already in sync". Deliberately keyed on
  // the diagram and its link only: edits must not reset this baseline.
  useEffect(() => {
    if (!doc) return;
    synced.current = { docId: doc.id, title: doc.title, elements: doc.elements };
    setStatus(doc.cloudId && user ? 'saved' : 'local');
    setError(null);
  }, [activeDocId, cloudId, user]); // eslint-disable-line

  useEffect(() => {
    if (!user || !cloudId || !elements) return;
    const last = synced.current;
    if (last && last.docId === activeDocId && last.title === title && last.elements === elements) return;
    setStatus('saving');
    const docId = activeDocId;
    const t = window.setTimeout(async () => {
      try {
        await drawingsApi.update(cloudId, { title: title.trim() || 'Untitled diagram', elements });
        synced.current = { docId, title, elements };
        setStatus('saved');
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Save failed';
        // Deleted from the account elsewhere: keep the local copy, drop the link.
        if (/not found|404/i.test(message)) linkCloud(docId, null);
        setStatus('error');
        setError(message);
      }
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [user, cloudId, activeDocId, title, elements, linkCloud]);

  /** Uploads the open diagram and links it, so later edits save to the account. */
  const saveToAccount = useCallback(async () => {
    const s = useDrawStore.getState();
    const current = s.docs.find((d) => d.id === s.activeDocId);
    if (!current || !user) return;
    setStatus('saving');
    try {
      const created = await drawingsApi.create(current.title.trim() || 'Untitled diagram', current.elements);
      synced.current = { docId: current.id, title: current.title, elements: current.elements };
      linkCloud(current.id, created.id);
      setStatus('saved');
      setError(null);
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }, [user, linkCloud]);

  return { status, error, signedIn: Boolean(user), linked: Boolean(cloudId), saveToAccount };
}
