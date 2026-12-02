import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { InfraNodeData } from '../layout/elk';
import { NODE_TYPES } from '@atlas/shared';
import { useAtlasStore } from '../store/useAtlasStore';
import { NodeIcon, layerClass } from '../ui/NodeIcon';

export function InfraNodeView({ data }: NodeProps<Node<InfraNodeData, 'infra'>>) {
  const { node } = data;
  const info = NODE_TYPES[node.type];
  const selected = useAtlasStore((s) => s.selectedId === node.id);

  return (
    <div className={`infra-node ${layerClass(node.layer)}${selected ? ' selected' : ''}`}>
      <Handle type="target" position={Position.Top} className="handle" />
      <div className="infra-node-glyph node-tile" aria-hidden="true">
        <NodeIcon type={node.type} size={15} />
      </div>
      <div className="infra-node-body">
        <div className="infra-node-label" title={node.label}>
          {node.label}
        </div>
        <div className="infra-node-role" title={node.product ?? info.label}>
          {node.product ?? info.label}
        </div>
      </div>
      {node.replicas && node.replicas > 1 && (
        <span className="infra-node-replicas tabular" title={`${node.replicas} replicas`}>
          ×{node.replicas}
        </span>
      )}
      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
}
