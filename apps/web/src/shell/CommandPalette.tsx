import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Braces,
  Copy,
  FileImage,
  FileCode2,
  GitCompareArrows,
  Maximize,
  Moon,
  Network,
  PenTool,
  Pencil,
  Search,
  Server,
  Telescope,
} from 'lucide-react';
import { LAYERS, NODE_TYPES, referenceArchitectures, toYaml } from '@atlas/shared';
import { CUSTOM_ID, useAtlasStore } from '../store/useAtlasStore';
import { useArchitecture } from '../store/useArchitecture';
import { useStagedView } from '../store/useStagedView';
import { NodeIcon, layerClass } from '../ui/NodeIcon';
import type { AppView } from './AppHeader';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  keywords: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  view: AppView;
  onNavigate: (view: AppView) => void;
}

/** Lower-cased words of the query must all appear somewhere in the item's text. */
function matches(item: CommandItem, words: string[]): boolean {
  if (words.length === 0) return true;
  const hay = `${item.label} ${item.hint ?? ''} ${item.keywords}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function CommandPalette({ open, onClose, view, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const arch = useArchitecture();
  const staged = useStagedView();
  const architectureId = useAtlasStore((s) => s.architectureId);
  const cloudArchitectures = useAtlasStore((s) => s.cloudArchitectures);
  const setArchitecture = useAtlasStore((s) => s.setArchitecture);
  const setAppMode = useAtlasStore((s) => s.setAppMode);
  const select = useAtlasStore((s) => s.select);
  const requestCanvas = useAtlasStore((s) => s.requestCanvas);
  const toggleTheme = useAtlasStore((s) => s.toggleTheme);
  const setCompareOpen = useAtlasStore((s) => s.setCompareOpen);
  const setNotice = useAtlasStore((s) => s.setNotice);
  const editorOpen = useAtlasStore((s) => s.editorOpen);
  const setEditorOpen = useAtlasStore((s) => s.setEditorOpen);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const out: CommandItem[] = [];
    const inStudio = () => {
      if (view !== 'studio') onNavigate('studio');
    };

    // Components of the architecture on screen, at the current stage.
    for (const n of staged?.arch.nodes ?? []) {
      out.push({
        id: `node:${n.id}`,
        group: arch ? `Components in ${arch.name}` : 'Components',
        label: n.label,
        hint: n.product ?? NODE_TYPES[n.type].label,
        icon: (
          <span className={`cmd-tile node-tile ${layerClass(n.layer)}`}>
            <NodeIcon type={n.type} size={14} />
          </span>
        ),
        keywords: `${n.id} ${NODE_TYPES[n.type].label} ${LAYERS[n.layer].label}`,
        run: () => {
          inStudio();
          select(n.id);
          requestCanvas({ kind: 'focus-node', id: n.id });
        },
      });
    }

    const hasStages = (arch?.stages?.length ?? 0) > 1;
    const actions: Omit<CommandItem, 'group'>[] = [
      { id: 'act:explore', label: 'Explore mode', icon: <Telescope size={16} />, keywords: 'view read', run: () => { inStudio(); setAppMode('explore'); } },
      { id: 'act:build', label: 'Build mode', hint: 'Edit a copy', icon: <Pencil size={16} />, keywords: 'edit palette yaml', run: () => { inStudio(); setAppMode('build'); } },
      ...(hasStages
        ? [{ id: 'act:compare', label: 'Compare stages', icon: <GitCompareArrows size={16} />, keywords: 'diff evolution stage', run: () => { inStudio(); setCompareOpen(true); } }]
        : []),
      {
        id: 'act:yaml-panel',
        label: editorOpen ? 'Hide YAML editor' : 'Show YAML editor',
        hint: 'Y',
        icon: <Braces size={16} />,
        keywords: 'yaml editor panel toggle code source',
        run: () => {
          inStudio();
          if (!editorOpen) setAppMode('build');
          setEditorOpen(!editorOpen);
        },
      },
      { id: 'act:fit', label: 'Fit diagram to screen', icon: <Maximize size={16} />, keywords: 'zoom view', run: () => { inStudio(); requestCanvas({ kind: 'fit-all' }); } },
      { id: 'act:png', label: 'Export as PNG', icon: <FileImage size={16} />, keywords: 'download image picture', run: () => { inStudio(); requestCanvas({ kind: 'export', format: 'png' }); } },
      { id: 'act:svg', label: 'Export as SVG', icon: <FileImage size={16} />, keywords: 'download vector image', run: () => { inStudio(); requestCanvas({ kind: 'export', format: 'svg' }); } },
      {
        id: 'act:yaml',
        label: 'Copy YAML',
        icon: <FileCode2 size={16} />,
        keywords: 'clipboard dsl source',
        run: () => {
          if (!arch) return;
          void navigator.clipboard
            .writeText(toYaml(arch))
            .then(() => setNotice('YAML copied to clipboard'))
            .catch(() => setNotice('Unable to copy YAML'));
        },
      },
      { id: 'act:theme', label: 'Toggle light / dark', icon: <Moon size={16} />, keywords: 'theme dark light mode', run: toggleTheme },
    ];
    for (const a of actions) out.push({ ...a, group: 'Actions' });

    const pages: [AppView, string, ReactNode][] = [
      ['guide', 'Guide', <BookOpen size={16} />],
      ['studio', 'Studio', <Network size={16} />],
      ['draw', 'Draw', <PenTool size={16} />],
      ['servers', 'Servers', <Server size={16} />],
    ];
    for (const [v, label, icon] of pages) {
      out.push({ id: `page:${v}`, group: 'Go to', label, icon, keywords: 'page navigate open', run: () => onNavigate(v) });
    }

    const openArch = (id: string) => {
      setArchitecture(id);
      inStudio();
      requestCanvas({ kind: 'fit-all' });
    };
    for (const a of referenceArchitectures) {
      out.push({
        id: `arch:${a.id}`,
        group: 'Reference architectures',
        label: a.name,
        hint: a.id === architectureId ? 'Open now' : a.scale,
        icon: <Network size={16} />,
        keywords: `${a.tags?.join(' ') ?? ''} reference`,
        run: () => openArch(a.id),
      });
    }
    for (const c of cloudArchitectures.filter((x) => !x.isReference)) {
      out.push({
        id: `arch:${c.id}`,
        group: 'Your architectures',
        label: c.title,
        hint: c.id === architectureId ? 'Open now' : c.companyId ? 'Company' : 'Personal',
        icon: <Network size={16} />,
        keywords: `${c.slug} cloud saved`,
        run: () => openArch(c.id),
      });
    }
    out.push({
      id: `arch:${CUSTOM_ID}`,
      group: 'Your architectures',
      label: 'Local draft',
      hint: 'Saved in this browser',
      icon: <Copy size={16} />,
      keywords: 'scratch custom yaml',
      run: () => {
        openArch(CUSTOM_ID);
        setAppMode('build');
      },
    });
    return out;
  }, [staged, arch, view, architectureId, cloudArchitectures, onNavigate, select, requestCanvas, setAppMode, setCompareOpen, setArchitecture, setNotice, toggleTheme, editorOpen, setEditorOpen]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = items.filter((i) => matches(i, words));
  // Without a query, components would push everything else off screen: show them only when searching.
  const shown = words.length === 0 ? filtered.filter((i) => !i.id.startsWith('node:')) : filtered.slice(0, 60);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const runAt = (index: number) => {
    const item = shown[index];
    if (!item) return;
    onClose();
    item.run();
  };

  let lastGroup = '';
  return (
    <div className="cmd-backdrop" onMouseDown={onClose}>
      <div
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="cmd-input-row">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder="Search components, architectures, actions…"
            value={query}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={shown[active] ? `cmd-${active}` : undefined}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(shown.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runAt(active);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div className="cmd-list" id="cmd-list" role="listbox" ref={listRef}>
          {shown.length === 0 && <div className="cmd-empty">No results for “{query}”.</div>}
          {shown.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <div key={item.id}>
                {header && <div className="cmd-group">{header}</div>}
                <div
                  id={`cmd-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  className="cmd-item"
                  onMouseMove={() => setActive(i)}
                  onClick={() => runAt(i)}
                >
                  <span className="cmd-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="cmd-item-label">{item.label}</span>
                  {item.hint && <span className="cmd-item-hint">{item.hint}</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="cmd-footer">
          <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> to move</span>
          <span><kbd className="kbd">↵</kbd> to run</span>
          {words.length === 0 && <span>Type to search components on the canvas</span>}
        </div>
      </div>
    </div>
  );
}
