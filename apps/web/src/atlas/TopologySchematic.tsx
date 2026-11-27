import { motion, AnimatePresence } from 'framer-motion';
import type { ArchitectureTier } from './atlasData';

interface TopologySchematicProps {
  tier: ArchitectureTier;
  scaleValue: number;
}

const MECHANICAL_EASE = [0.16, 1, 0.3, 1] as const;

function buildOrthogonalPath(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) / 2;
  if (Math.abs(y1 - y2) < 2) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
}

export function TopologySchematic({ tier, scaleValue }: TopologySchematicProps) {
  const nodeMap = new Map(tier.nodes.map((n) => [n.id, n]));

  return (
    <div className="atlas-schematic-frame">
      <div className="atlas-schematic-header">
        <span className="atlas-mono-label">TOPOLOGY SCHEMATIC // {tier.code} — {tier.name.toUpperCase()}</span>
        <span className="atlas-mono-label">{tier.nodes.length} NODES · {tier.rpsLabel}</span>
      </div>
      <p className="atlas-schematic-summary">{tier.summary}</p>

      <svg
        viewBox="0 0 820 250"
        className="atlas-schematic-svg"
        role="img"
        aria-label={`${tier.name} architecture schematic`}
      >
        <defs>
          <pattern id="atlas-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="rgba(20, 21, 24, 0.06)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="820" height="250" fill="url(#atlas-grid)" />

        {/* Orthogonal Circuit Paths + Animated Data Packet Pulses */}
        {tier.edges.map((edge, idx) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;

          const x1 = from.x + 62;
          const y1 = from.y;
          const x2 = to.x - 62;
          const y2 = to.y;
          const d = buildOrthogonalPath(x1, y1, x2, y2);

          return (
            <g key={`${tier.id}-${edge.id}`}>
              <path
                d={d}
                fill="none"
                stroke="#C9C6BC"
                strokeWidth="1.5"
                strokeLinecap="square"
              />
              {/* Animated Data Packet Pulse */}
              <circle r="3" fill="#0047FF">
                <animateMotion
                  dur={`${1.6 + (idx % 3) * 0.35}s`}
                  repeatCount="indefinite"
                  path={d}
                />
              </circle>
              {edge.label && (
                <text
                  x={(x1 + x2) / 2}
                  y={(y1 + y2) / 2 - 8}
                  textAnchor="middle"
                  className="atlas-svg-edge-label"
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Hardware / Service Nodes */}
        <AnimatePresence mode="popLayout">
          {tier.nodes.map((node) => {
            const isBottlenecked =
              typeof node.bottleneckAt === 'number' && scaleValue >= node.bottleneckAt;

            return (
              <motion.g
                key={`${tier.id}-${node.id}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.38, ease: MECHANICAL_EASE }}
              >
                <rect
                  x={node.x - 62}
                  y={node.y - 26}
                  width="124"
                  height="52"
                  rx="3"
                  fill="#FFFFFF"
                  stroke={isBottlenecked ? '#FF4D00' : '#2A2B2F'}
                  strokeWidth={isBottlenecked ? '1.75' : '1'}
                />
                {/* Status LED */}
                <circle
                  cx={node.x + 50}
                  cy={node.y - 14}
                  r="3"
                  fill={isBottlenecked ? '#FF4D00' : '#0047FF'}
                />
                <text x={node.x - 52} y={node.y - 4} className="atlas-svg-node-title">
                  {node.label}
                </text>
                <text x={node.x - 52} y={node.y + 12} className="atlas-svg-node-sub">
                  {node.sublabel}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>
    </div>
  );
}
