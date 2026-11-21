import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { yaml } from '@codemirror/lang-yaml';
import { lintGutter, setDiagnostics } from '@codemirror/lint';
import { indentWithTab } from '@codemirror/commands';
import { oneDark } from '@codemirror/theme-one-dark';
import type { Diagnostic } from '../dsl/parse';
import { atlasCompletion } from './completion';

export interface YamlEditorHandle {
  /** Replace the whole document (load, import, format). Not added to undo as typing. */
  replace: (text: string) => void;
  /**
   * Select a range and scroll it into view. `focus` moves keyboard focus into
   * the editor; canvas selections must not, or Delete would edit the text.
   */
  reveal: (from: number, to: number, focus?: boolean) => void;
  showDiagnostics: (diagnostics: Diagnostic[]) => void;
}

interface Props {
  initialText: string;
  onChange: (text: string) => void;
  ref?: Ref<YamlEditorHandle>;
}

const atlasTheme = EditorView.theme(
  {
    '&': { height: '100%', fontSize: '12.5px', backgroundColor: '#0b1220' },
    '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
    '.cm-gutters': { backgroundColor: '#0b1220', borderRight: '1px solid #1f2a44' },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#111a2e' },
  },
  { dark: true },
);

export function YamlEditor({ initialText, onChange, ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialText,
        extensions: [
          basicSetup,
          keymap.of([indentWithTab]),
          yaml(),
          EditorView.lineWrapping,
          EditorState.languageData.of(() => [{ autocomplete: atlasCompletion }]),
          lintGutter(),
          oneDark,
          atlasTheme,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // The editor is created once; later text arrives through the handle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    replace: (text) => {
      const v = view.current;
      if (!v) return;
      const old = v.state.doc.toString();
      if (old === text) return;
      // Replace only the span that differs, so the cursor and scroll position survive canvas edits.
      let start = 0;
      while (start < old.length && start < text.length && old[start] === text[start]) start++;
      let endOld = old.length;
      let endNew = text.length;
      while (endOld > start && endNew > start && old[endOld - 1] === text[endNew - 1]) {
        endOld--;
        endNew--;
      }
      v.dispatch({ changes: { from: start, to: endOld, insert: text.slice(start, endNew) } });
    },
    reveal: (from, to, focus = false) => {
      const v = view.current;
      if (!v) return;
      const len = v.state.doc.length;
      const a = Math.min(from, len);
      const b = Math.min(to, len);
      v.dispatch({ selection: { anchor: a, head: b }, effects: EditorView.scrollIntoView(a, { y: 'center' }) });
      if (focus) v.focus();
    },
    showDiagnostics: (diagnostics) => {
      const v = view.current;
      if (!v) return;
      // Diagnostics come from a debounced parse; clamp in case the text moved on.
      const len = v.state.doc.length;
      const clamped = diagnostics.map((d) => ({
        from: Math.min(d.from, len),
        to: Math.min(d.to, len),
        severity: d.severity,
        message: d.message,
      }));
      v.dispatch(setDiagnostics(v.state, clamped));
    },
  }));

  return <div className="yaml-editor" ref={host} />;
}
