import type { ReactNode } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  BringToFront,
  CopyPlus,
  Group,
  SendToBack,
  Trash,
  Ungroup,
} from 'lucide-react';
import { LAYER_HEX } from '../iconAssets';
import type { DrawTheme } from '../renderer';
import type { AlignMode, ArrowRouting, FillStyle, StrokeStyle } from '../types';
import { useDrawStore } from '../useDrawStore';

const STROKES: Record<DrawTheme, string[]> = {
  light: ['#171717', '#737373', '#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed'],
  dark: ['#e5e5e5', '#a3a3a3', '#60a5fa', '#34d399', '#fbbf24', '#f87171', '#c084fc'],
};
const FILLS: Record<DrawTheme, string[]> = {
  light: ['#ffffff', '#f5f5f5', '#dbeafe', '#d1fae5', '#fef3c7', '#fee2e2', '#ede9fe'],
  dark: ['#171717', '#262626', '#172554', '#022c22', '#451a03', '#450a0a', '#2e1065'],
};

const ALIGN: { mode: AlignMode; label: string; icon: typeof AlignStartVertical }[] = [
  { mode: 'left', label: 'Align left', icon: AlignStartVertical },
  { mode: 'center', label: 'Align centre', icon: AlignCenterVertical },
  { mode: 'right', label: 'Align right', icon: AlignEndVertical },
  { mode: 'top', label: 'Align top', icon: AlignStartHorizontal },
  { mode: 'middle', label: 'Align middle', icon: AlignCenterHorizontal },
  { mode: 'bottom', label: 'Align bottom', icon: AlignEndHorizontal },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dw-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="dw-swatches" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          className="dw-swatch"
          style={{ background: c }}
          onClick={() => onPick(c)}
        />
      ))}
    </div>
  );
}

function Segmented<T extends string | number>({
  options,
  value,
  onPick,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onPick: (v: T) => void;
  label: string;
}) {
  return (
    <div className="dw-segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onPick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function StylePanel({ theme }: { theme: DrawTheme }) {
  const selectedIds = useDrawStore((s) => s.selectedIds);
  const elements = useDrawStore((s) => s.elements);
  const updateSelectedStyle = useDrawStore((s) => s.updateSelectedStyle);
  const bringToFront = useDrawStore((s) => s.bringToFront);
  const sendToBack = useDrawStore((s) => s.sendToBack);
  const groupSelected = useDrawStore((s) => s.groupSelected);
  const ungroupSelected = useDrawStore((s) => s.ungroupSelected);
  const deleteSelected = useDrawStore((s) => s.deleteSelected);
  const duplicateSelected = useDrawStore((s) => s.duplicateSelected);
  const alignSelected = useDrawStore((s) => s.alignSelected);
  const distributeSelected = useDrawStore((s) => s.distributeSelected);

  if (selectedIds.length === 0) return null;
  const first = elements.find((el) => el.id === selectedIds[0]);
  if (!first) return null;

  const isConnector = first.type === 'arrow' || first.type === 'line';
  const hasFill = !isConnector && first.type !== 'text' && first.type !== 'freedraw';
  const shapesSelected = elements.filter((el) => selectedIds.includes(el.id) && el.type !== 'arrow' && el.type !== 'line').length;

  return (
    <aside className="dw-panel dw-style" aria-label="Style">
      <div className="dw-panel-head">
        <span>{selectedIds.length > 1 ? `${selectedIds.length} selected` : first.type === 'icon' ? 'Component' : first.type}</span>
      </div>

      <Section title="Stroke">
        <Swatches label="Stroke colour" colors={STROKES[theme]} value={first.strokeColor} onPick={(c) => updateSelectedStyle({ strokeColor: c })} />
      </Section>

      {first.type === 'icon' && (
        <Section title="Icon colour">
          <Swatches
            label="Icon colour"
            colors={Object.values(LAYER_HEX)}
            value={first.iconColor ?? ''}
            onPick={(c) => updateSelectedStyle({ iconColor: c })}
          />
        </Section>
      )}

      {hasFill && (
        <>
          <Section title="Background">
            <Swatches label="Background colour" colors={FILLS[theme]} value={first.fillColor} onPick={(c) => updateSelectedStyle({ fillColor: c })} />
          </Section>
          <Section title="Fill">
            <Segmented<FillStyle>
              label="Fill style"
              value={first.fillStyle}
              onPick={(v) => updateSelectedStyle({ fillStyle: v })}
              options={[
                { value: 'hachure', label: 'Hatch' },
                { value: 'solid', label: 'Solid' },
                { value: 'none', label: 'None' },
              ]}
            />
          </Section>
        </>
      )}

      <Section title="Stroke width">
        <Segmented<number>
          label="Stroke width"
          value={first.strokeWidth}
          onPick={(v) => updateSelectedStyle({ strokeWidth: v })}
          options={[
            { value: 1, label: 'Thin' },
            { value: 2, label: 'Medium' },
            { value: 4, label: 'Bold' },
          ]}
        />
      </Section>

      <Section title="Line style">
        <Segmented<StrokeStyle>
          label="Line style"
          value={first.strokeStyle}
          onPick={(v) => updateSelectedStyle({ strokeStyle: v })}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'dotted', label: 'Dotted' },
          ]}
        />
      </Section>

      {isConnector && (
        <Section title="Routing">
          <Segmented<ArrowRouting>
            label="Routing"
            value={first.routing ?? 'straight'}
            onPick={(v) => updateSelectedStyle({ routing: v })}
            options={[
              { value: 'straight', label: 'Straight' },
              { value: 'curved', label: 'Curved' },
              { value: 'orthogonal', label: 'Elbow' },
            ]}
          />
        </Section>
      )}

      {shapesSelected >= 2 && (
        <Section title="Align">
          <div className="dw-icon-row">
            {ALIGN.map(({ mode, label, icon: Icon }) => (
              <button key={mode} type="button" className="dw-icon-btn" onClick={() => alignSelected(mode)} title={label} aria-label={label}>
                <Icon size={16} />
              </button>
            ))}
          </div>
          {shapesSelected >= 3 && (
            <div className="dw-icon-row">
              <button
                type="button"
                className="dw-icon-btn dw-wide"
                onClick={() => distributeSelected('horizontal')}
                title="Equal horizontal spacing"
              >
                <AlignHorizontalDistributeCenter size={16} aria-hidden="true" />
                <span>Space horizontally</span>
              </button>
              <button
                type="button"
                className="dw-icon-btn dw-wide"
                onClick={() => distributeSelected('vertical')}
                title="Equal vertical spacing"
              >
                <AlignVerticalDistributeCenter size={16} aria-hidden="true" />
                <span>Space vertically</span>
              </button>
            </div>
          )}
        </Section>
      )}

      <Section title="Arrange">
        <div className="dw-icon-row">
          <button type="button" className="dw-icon-btn" onClick={bringToFront} title="Bring to front" aria-label="Bring to front">
            <BringToFront size={16} />
          </button>
          <button type="button" className="dw-icon-btn" onClick={sendToBack} title="Send to back" aria-label="Send to back">
            <SendToBack size={16} />
          </button>
          <button type="button" className="dw-icon-btn" onClick={duplicateSelected} title="Duplicate (⌘D)" aria-label="Duplicate">
            <CopyPlus size={16} />
          </button>
          {selectedIds.length > 1 && (
            <button type="button" className="dw-icon-btn" onClick={groupSelected} title="Group" aria-label="Group">
              <Group size={16} />
            </button>
          )}
          {first.groupId && (
            <button type="button" className="dw-icon-btn" onClick={ungroupSelected} title="Ungroup" aria-label="Ungroup">
              <Ungroup size={16} />
            </button>
          )}
          <button type="button" className="dw-icon-btn is-danger" onClick={deleteSelected} title="Delete (Del)" aria-label="Delete">
            <Trash size={16} />
          </button>
        </div>
      </Section>
    </aside>
  );
}
