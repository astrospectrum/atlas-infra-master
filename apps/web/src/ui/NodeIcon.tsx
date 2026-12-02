import type { LayerId, NodeType } from '@atlas/shared';
import {
  Activity,
  ArrowRightLeft,
  Box,
  Brain,
  BrickWall,
  Cloud,
  Database,
  DoorOpen,
  Globe,
  HardDrive,
  Hexagon,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  Repeat,
  Scale,
  ScrollText,
  Search,
  Shield,
  Shuffle,
  Tag,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/** One outline icon per node type; replaces the emoji glyphs in the shared vocabulary. */
export const NODE_ICONS: Record<NodeType, LucideIcon> = {
  user: Users,
  dns: Globe,
  cdn: Cloud,
  waf: Shield,
  'load-balancer': Scale,
  ingress: DoorOpen,
  firewall: BrickWall,
  bastion: KeyRound,
  nat: ArrowRightLeft,
  'k8s-control-plane': Brain,
  'k8s-node': Hexagon,
  service: Box,
  vm: Monitor,
  database: Database,
  'db-proxy': Shuffle,
  cache: Zap,
  queue: Mail,
  'object-storage': HardDrive,
  search: Search,
  monitoring: Activity,
  logging: ScrollText,
  'ci-cd': Repeat,
  registry: Tag,
  secrets: Lock,
};

interface NodeIconProps {
  type: NodeType;
  size?: number;
  className?: string;
}

export function NodeIcon({ type, size = 16, className }: NodeIconProps) {
  const Icon = NODE_ICONS[type] ?? Box;
  return <Icon size={size} strokeWidth={2} className={className} aria-hidden="true" />;
}

/** Class that sets `--layer-c` so tiles, dots and borders pick up the layer colour. */
export function layerClass(layer: LayerId | undefined): string {
  return `layer-${layer ?? 'services'}`;
}
