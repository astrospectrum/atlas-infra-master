import { Braces } from 'lucide-react';
import { useAtlasStore } from '../store/useAtlasStore';

/** Slim handle shown in Build mode while the YAML panel is hidden: one click brings it back. */
export function YamlTab() {
  const setEditorOpen = useAtlasStore((s) => s.setEditorOpen);
  const diagnostics = useAtlasStore((s) => s.diagnostics);
  const errors = diagnostics.filter((d) => d.severity === 'error').length;
  const warnings = diagnostics.length - errors;
  const tone = errors ? 'bad' : warnings ? 'warn' : 'ok';
  const summary = errors
    ? `${errors} error${errors > 1 ? 's' : ''}`
    : warnings
      ? `${warnings} warning${warnings > 1 ? 's' : ''}`
      : 'valid';

  return (
    <button
      type="button"
      className="yaml-tab"
      onClick={() => setEditorOpen(true)}
      title={`Show YAML (Y) · ${summary}`}
      aria-label={`Show YAML editor, ${summary}`}
    >
      <Braces size={15} aria-hidden="true" />
      <span className="yaml-tab-label">YAML</span>
      <span className={`yaml-tab-dot ${tone}`} aria-hidden="true" />
    </button>
  );
}
