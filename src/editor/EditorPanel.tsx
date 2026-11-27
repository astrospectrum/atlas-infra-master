import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useAtlasStore } from '../store/useAtlasStore';
import { replaceDraft, shareUrl } from '../store/draftActions';
import { BLANK_TEMPLATE, formatYaml, locateItem } from '../dsl/parse';
import { DetailCard } from '../components/DetailCard';
import { YamlEditor, type YamlEditorHandle } from './YamlEditor';

type Tab = 'yaml' | 'details';

/** Above this, share links get unreliable in chat apps and some browsers. */
const MAX_SHARE_URL = 8000;

export default function EditorPanel() {
  const draftText = useAtlasStore((s) => s.draftText);
  const draftTextRev = useAtlasStore((s) => s.draftTextRev);
  const draftEditRev = useAtlasStore((s) => s.draftEditRev);
  const diagnostics = useAtlasStore((s) => s.diagnostics);
  const draft = useAtlasStore((s) => s.draft);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const setDraftText = useAtlasStore((s) => s.setDraftText);
  const loadDraftText = useAtlasStore((s) => s.loadDraftText);

  const editor = useRef<YamlEditorHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>('yaml');
  const [notice, setNotice] = useState<string | null>(null);

  // Text replaced from outside (template, import, share link, canvas edits) flows into the editor.
  useEffect(() => {
    editor.current?.replace(useAtlasStore.getState().draftText);
  }, [draftTextRev, draftEditRev]);

  useEffect(() => {
    editor.current?.showDiagnostics(diagnostics);
  }, [diagnostics]);

  // Clicking a node or group on the canvas jumps to its definition.
  useEffect(() => {
    if (!selectedId || tab !== 'yaml') return;
    const range = locateItem(useAtlasStore.getState().draftText, selectedId);
    if (range) editor.current?.reveal(range[0], range[1]);
  }, [selectedId, tab]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');

  const onFormat = () => {
    const out = formatYaml(draftText);
    if (out === undefined) setNotice('Fix syntax errors before formatting');
    else loadDraftText(out);
  };

  const onShare = async () => {
    const url = shareUrl(draftText);
    if (url.length > MAX_SHARE_URL) {
      setNotice('Too large for a link; use Download instead');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied');
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const onDownload = () => {
    const blob = new Blob([draftText], { type: 'text/yaml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${draft?.id ?? 'architecture'}.yaml`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    replaceDraft(await file.text(), `"${file.name}"`);
  };

  return (
    <aside className="editor-panel">
      <div className="editor-tabs">
        <button className={tab === 'yaml' ? 'on' : ''} onClick={() => setTab('yaml')}>
          YAML
        </button>
        <button className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>
          Details
        </button>
        <span className={`editor-status ${errors.length ? 'bad' : warnings.length ? 'warn' : 'ok'}`}>
          {errors.length
            ? `${errors.length} error${errors.length > 1 ? 's' : ''}${draft ? ' · showing last valid' : ''}`
            : warnings.length
              ? `${warnings.length} warning${warnings.length > 1 ? 's' : ''}`
              : '✓ valid'}
        </span>
      </div>

      <div className="editor-toolbar">
        <button onClick={() => replaceDraft(BLANK_TEMPLATE, 'the starter template')} title="Start from the starter template">
          New
        </button>
        <button onClick={() => fileInput.current?.click()} title="Open a .yaml or .json file">
          Import
        </button>
        <button onClick={onDownload} title="Save as a .yaml file">
          Download
        </button>
        <button onClick={onFormat} title="Re-indent, keeping comments">
          Format
        </button>
        <button onClick={onShare} title="Copy a link that contains this architecture">
          Share link
        </button>
        {notice && <span className="editor-notice">{notice}</span>}
        <input ref={fileInput} type="file" accept=".yaml,.yml,.json" hidden onChange={onImport} />
      </div>

      {/* Kept mounted while on the Details tab so undo history and scroll survive. */}
      <div className="editor-body" hidden={tab !== 'yaml'}>
        <YamlEditor ref={editor} initialText={draftText} onChange={setDraftText} />
      </div>
      {tab === 'details' && <DetailCard />}

      {tab === 'yaml' && diagnostics.length > 0 && (
        <ul className="editor-issues">
          {diagnostics.map((d, i) => (
            <li key={i} className={d.severity} onClick={() => editor.current?.reveal(d.from, d.to, true)}>
              <span className="issue-line">L{d.line}</span>
              {d.message}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
