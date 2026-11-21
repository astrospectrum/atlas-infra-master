import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { InfraNodeData } from '../layout/elk';
import { NODE_TYPES } from '../dsl/vocabulary';
import { useAtlasStore } from '../store/useAtlasStore';

export function InfraNodeView({ data }: NodeProps<Node<InfraNodeData, 'infra'>>) {
  const { node } = data;
  const info = NODE_TYPES[node.type];
  const selected = useAtlasStore((s) => s.selectedId === node.id);

  return (
    <div className={`infra-node${selected ? ' selected' : ''}`} style={{ borderColor: info.color }}>
      <Handle type="target" position={Position.Top} className="handle" />
      <div className="infra-node-glyph" style={{ background: info.color }}>
        {info.glyph}
      </div>
      <div className="infra-node-body">
        <div className="infra-node-label">{node.label}</div>
        <div className="infra-node-product">{node.product ?? info.label}</div>
      </div>
      {node.replicas && node.replicas > 1 && <div className="infra-node-badge">×{node.replicas}</div>}
      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
}
