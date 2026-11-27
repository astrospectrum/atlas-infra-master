import type { NodeProps, Node } from '@xyflow/react';
import type { GroupNodeData } from '../layout/elk';
import { useAtlasStore } from '../store/useAtlasStore';

const KIND_COLORS: Record<string, string> = {
  region: '#475569',
  datacenter: '#475569',
  vpc: '#0ea5e9',
  subnet: '#0ea5e9',
  cluster: '#326ce5',
  namespace: '#22c55e',
  zone: '#64748b',
};

export function GroupNodeView({ data }: NodeProps<Node<GroupNodeData, 'zone'>>) {
  const { group } = data;
  const selected = useAtlasStore((s) => s.selectedId === group.id);
  const color = KIND_COLORS[group.kind] ?? '#64748b';
  const zone = group.meta?.zone;

  return (
    <div className={`group-node kind-${group.kind}${selected ? ' selected' : ''}`} style={{ borderColor: color }}>
      <div className="group-node-title" style={{ color }}>
        <span className="group-node-kind">{group.kind}</span>
        {group.label}
        {zone && <span className={`zone-tag zone-${zone}`}>{zone}</span>}
      </div>
    </div>
  );
}
