export type TierId =
  | 'monolith-node'
  | 'distributed-cluster'
  | 'global-edge-mesh'
  | 'event-driven-core';

export interface SchematicNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  category: 'edge' | 'compute' | 'data' | 'async';
  bottleneckAt?: number; // user scale index (0..100) where this node bottlenecks
  bottleneckReason?: string;
}

export interface SchematicEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface MigrationRow {
  fromTier: string;
  toTier: string;
  triggerSymptoms: string[];
  migrationCost: 'Low' | 'Medium' | 'High' | 'Very High';
  operationalComplexity: 'Low' | 'Moderate' | 'High' | 'Extreme';
  concreteSwaps: string[];
}

export interface ArchitectureTier {
  id: TierId;
  index: number;
  code: string;
  name: string;
  capacityLabel: string;
  rpsLabel: string;
  latencyLabel: string;
  minUsers: number;
  maxUsers: number;
  coreStack: string[];
  summary: string;
  blueprintArchId: string; // maps to existing reference architecture id
  nodes: SchematicNode[];
  edges: SchematicEdge[];
}

export const ARCHITECTURE_TIERS: ArchitectureTier[] = [
  {
    id: 'monolith-node',
    index: 0,
    code: 'TIER 01',
    name: 'Monolith Node',
    capacityLabel: '0 -> 50K Users',
    rpsLabel: '< 200 RPS',
    latencyLabel: '12ms p95',
    minUsers: 1_000,
    maxUsers: 50_000,
    coreStack: ['Next.js + Node API', 'Single Postgres', 'Cloudflare DNS'],
    summary:
      'Single-region vertical compute with an attached relational database. Zero distributed-systems tax, instant deploys, and deterministic debugging.',
    blueprintArchId: 'simple-web-app',
    nodes: [
      { id: 'client', label: 'Client', sublabel: 'HTTPS / TLS 1.3', x: 95, y: 125, category: 'edge' },
      { id: 'cdn', label: 'Edge DNS', sublabel: 'Cloudflare Proxy', x: 280, y: 125, category: 'edge' },
      {
        id: 'app',
        label: 'Monolith API',
        sublabel: 'Node / Container',
        x: 480,
        y: 125,
        category: 'compute',
        bottleneckAt: 32,
        bottleneckReason: 'CPU saturation on synchronous SSR + API handlers',
      },
      {
        id: 'db',
        label: 'Primary Postgres',
        sublabel: 'Single Instance',
        x: 685,
        y: 125,
        category: 'data',
        bottleneckAt: 26,
        bottleneckReason: 'Database Lock Contention & Connection Pool Exhaustion',
      },
    ],
    edges: [
      { id: 'e1', from: 'client', to: 'cdn', label: 'DNS' },
      { id: 'e2', from: 'cdn', to: 'app', label: 'HTTPS' },
      { id: 'e3', from: 'app', to: 'db', label: 'TCP 5432' },
    ],
  },
  {
    id: 'distributed-cluster',
    index: 1,
    code: 'TIER 02',
    name: 'Distributed Cluster',
    capacityLabel: '50K -> 500K Users',
    rpsLabel: '200 -> 5K RPS',
    latencyLabel: '24ms p95',
    minUsers: 50_000,
    maxUsers: 500_000,
    coreStack: ['AWS ECS + ALB', 'Postgres Primary + Read Replica', 'Redis Cache'],
    summary:
      'Stateless horizontal compute behind a Layer-7 load balancer. Read replicas and in-memory caching absorb 85%+ of read pressure.',
    blueprintArchId: 'three-tier-network',
    nodes: [
      { id: 'client', label: 'Client', sublabel: 'HTTPS / HTTP2', x: 90, y: 125, category: 'edge' },
      { id: 'alb', label: 'L7 Load Balancer', sublabel: 'TLS + Healthcheck', x: 245, y: 125, category: 'edge' },
      { id: 'app-a', label: 'API Node A', sublabel: 'ECS Task', x: 405, y: 70, category: 'compute' },
      { id: 'app-b', label: 'API Node B', sublabel: 'ECS Task', x: 405, y: 180, category: 'compute' },
      {
        id: 'redis',
        label: 'Redis Cache',
        sublabel: 'In-Memory LRU',
        x: 570,
        y: 60,
        category: 'data',
      },
      {
        id: 'pg-primary',
        label: 'PG Primary',
        sublabel: 'Writes + Tx',
        x: 570,
        y: 145,
        category: 'data',
        bottleneckAt: 62,
        bottleneckReason: 'Write-ahead log contention in single-region primary',
      },
      {
        id: 'pg-replica',
        label: 'PG Read Replica',
        sublabel: 'Async Streaming',
        x: 725,
        y: 145,
        category: 'data',
      },
    ],
    edges: [
      { id: 'e1', from: 'client', to: 'alb', label: 'HTTPS' },
      { id: 'e2', from: 'alb', to: 'app-a' },
      { id: 'e3', from: 'alb', to: 'app-b' },
      { id: 'e4', from: 'app-a', to: 'redis', label: 'GET' },
      { id: 'e5', from: 'app-b', to: 'pg-primary', label: 'WRITE' },
      { id: 'e6', from: 'pg-primary', to: 'pg-replica', label: 'WAL' },
    ],
  },
  {
    id: 'global-edge-mesh',
    index: 2,
    code: 'TIER 03',
    name: 'Global Edge Mesh',
    capacityLabel: '500K -> 5M Users',
    rpsLabel: '5K -> 50K RPS',
    latencyLabel: '18ms p95',
    minUsers: 500_000,
    maxUsers: 5_000_000,
    coreStack: ['Multi-Region K8s', 'Edge Workers', 'Aurora Global DB', 'Redis Cluster'],
    summary:
      'Geo-routed compute across multiple availability zones and continents. Edge workers terminate auth and static state close to the user.',
    blueprintArchId: 'k8s-prod-cluster',
    nodes: [
      { id: 'client', label: 'Global Clients', sublabel: 'Anycast GeoDNS', x: 90, y: 125, category: 'edge' },
      { id: 'edge', label: 'Edge Workers', sublabel: 'Auth + Rate Limit', x: 245, y: 125, category: 'edge' },
      { id: 'k8s-us', label: 'K8s US-East', sublabel: 'Ingress + Pods', x: 410, y: 70, category: 'compute' },
      { id: 'k8s-eu', label: 'K8s EU-Central', sublabel: 'Ingress + Pods', x: 410, y: 180, category: 'compute' },
      { id: 'redis-c', label: 'Redis Cluster', sublabel: 'Sharded Cache', x: 575, y: 70, category: 'data' },
      {
        id: 'aurora',
        label: 'Aurora Global',
        sublabel: 'Cross-Region Sync',
        x: 575,
        y: 180,
        category: 'data',
        bottleneckAt: 86,
        bottleneckReason: 'Cross-region synchronous commit latency & hot shards',
      },
      { id: 'obs', label: 'OTel Collector', sublabel: 'Traces + Metrics', x: 725, y: 125, category: 'async' },
    ],
    edges: [
      { id: 'e1', from: 'client', to: 'edge', label: 'ANYCAST' },
      { id: 'e2', from: 'edge', to: 'k8s-us', label: 'US' },
      { id: 'e3', from: 'edge', to: 'k8s-eu', label: 'EU' },
      { id: 'e4', from: 'k8s-us', to: 'redis-c' },
      { id: 'e5', from: 'k8s-eu', to: 'aurora' },
      { id: 'e6', from: 'k8s-us', to: 'obs' },
    ],
  },
  {
    id: 'event-driven-core',
    index: 3,
    code: 'TIER 04',
    name: 'Event-Driven Core',
    capacityLabel: '5M+ Users',
    rpsLabel: '50K+ RPS',
    latencyLabel: '9ms p95',
    minUsers: 5_000_000,
    maxUsers: 20_000_000,
    coreStack: ['Kafka Event Mesh', 'Sharded CockroachDB', 'Microservices', 'ClickHouse'],
    summary:
      'Decoupled asynchronous backbone. Writes are accepted into partitioned event logs, processed by domain workers, and materialized into purpose-built stores.',
    blueprintArchId: 'web-evolution',
    nodes: [
      { id: 'edge', label: 'Global Edge', sublabel: 'Anycast + WAF', x: 90, y: 125, category: 'edge' },
      { id: 'gateway', label: 'API Gateway', sublabel: 'gRPC / Protobuf', x: 245, y: 125, category: 'compute' },
      { id: 'kafka', label: 'Kafka Mesh', sublabel: 'Partitioned Log', x: 405, y: 125, category: 'async' },
      { id: 'workers', label: 'Domain Workers', sublabel: 'Stateless Consumers', x: 570, y: 70, category: 'compute' },
      { id: 'crdb', label: 'CockroachDB', sublabel: 'Sharded Raft', x: 570, y: 180, category: 'data' },
      { id: 'ch', label: 'ClickHouse', sublabel: 'OLAP Telemetry', x: 725, y: 125, category: 'data' },
    ],
    edges: [
      { id: 'e1', from: 'edge', to: 'gateway', label: 'gRPC' },
      { id: 'e2', from: 'gateway', to: 'kafka', label: 'PRODUCE' },
      { id: 'e3', from: 'kafka', to: 'workers', label: 'CONSUME' },
      { id: 'e4', from: 'workers', to: 'crdb', label: 'TX' },
      { id: 'e5', from: 'kafka', to: 'ch', label: 'STREAM' },
    ],
  },
];

export const MIGRATION_MATRIX: MigrationRow[] = [
  {
    fromTier: 'Monolith Node',
    toTier: 'Distributed Cluster',
    triggerSymptoms: [
      'p95 API latency > 350ms during traffic spikes',
      'Postgres CPU > 80% from read-heavy queries',
      'Zero-downtime deploys require draining connections',
    ],
    migrationCost: 'Low',
    operationalComplexity: 'Moderate',
    concreteSwaps: [
      'Move from Heroku / Render -> AWS ECS + ALB + RDS',
      'Introduce Redis for session & hot-query caching',
      'Add 1-2 Postgres Read Replicas for analytics & reads',
    ],
  },
  {
    fromTier: 'Distributed Cluster',
    toTier: 'Global Edge Mesh',
    triggerSymptoms: [
      'Cross-continent RTT > 180ms for EU / APAC users',
      'Single-AZ outage causes full service unavailability',
      'Autoscaling takes > 90s to provision new containers',
    ],
    migrationCost: 'Medium',
    operationalComplexity: 'High',
    concreteSwaps: [
      'Move from single-region ECS -> Multi-Region Kubernetes (EKS)',
      'Introduce Cloudflare Workers / Fastly Compute at the edge',
      'Migrate RDS Postgres -> Aurora Global Database',
    ],
  },
  {
    fromTier: 'Global Edge Mesh',
    toTier: 'Event-Driven Core',
    triggerSymptoms: [
      'Synchronous microservice chains cause cascading timeouts',
      'Write-heavy tables hit single-primary IOPS ceiling',
      'Analytical queries degrade transactional OLTP throughput',
    ],
    migrationCost: 'Very High',
    operationalComplexity: 'Extreme',
    concreteSwaps: [
      'Introduce Apache Kafka / Redpanda for async eventing',
      'Shard relational state with CockroachDB or Vitess',
      'Offload OLAP & telemetry streams to ClickHouse',
    ],
  },
];

export function getTierForScaleSlider(sliderValue: number): ArchitectureTier {
  if (sliderValue < 25) return ARCHITECTURE_TIERS[0];
  if (sliderValue < 55) return ARCHITECTURE_TIERS[1];
  if (sliderValue < 82) return ARCHITECTURE_TIERS[2];
  return ARCHITECTURE_TIERS[3];
}

export function formatSimulatedUsers(sliderValue: number): {
  users: string;
  rps: string;
  latency: string;
} {
  if (sliderValue < 25) {
    const k = Math.max(1, Math.round(1 + (sliderValue / 25) * 49));
    return { users: `${k}K MAU`, rps: `${Math.round(k * 3.5)} RPS`, latency: '12ms p95' };
  }
  if (sliderValue < 55) {
    const k = Math.round(50 + ((sliderValue - 25) / 30) * 450);
    return { users: `${k}K MAU`, rps: `${(k * 0.01).toFixed(1)}K RPS`, latency: '24ms p95' };
  }
  if (sliderValue < 82) {
    const m = (0.5 + ((sliderValue - 55) / 27) * 4.5).toFixed(1);
    return { users: `${m}M MAU`, rps: `${Math.round(Number(m) * 9.5)}K RPS`, latency: '18ms p95' };
  }
  const m = (5 + ((sliderValue - 82) / 18) * 15).toFixed(1);
  return { users: `${m}M+ MAU`, rps: `${Math.round(Number(m) * 8)}K RPS`, latency: '9ms p95' };
}
