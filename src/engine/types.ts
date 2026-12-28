export type NodeKind =
  | 'client'
  | 'loadBalancer'
  | 'service'
  | 'cache'
  | 'queue'
  | 'database'
  | 'externalApi';

export type RuntimeProfileId =
  | 'nodejs'
  | 'nodejs-express'
  | 'nodejs-nestjs'
  | 'python-async'
  | 'python-litestar'
  | 'python-sync'
  | 'python-flask'
  | 'python-celery'
  | 'go'
  | 'php-fpm'
  | 'php-apache'
  | 'php-laravel'
  | 'php-symfony'
  | 'php-yii2';

export type DbProfileId =
  | 'postgres'
  | 'mysql'
  | 'mariadb'
  | 'sqlite'
  | 'mssql'
  | 'cockroachdb'
  | 'clickhouse'
  | 'redis'
  | 'mongodb'
  | 'elasticsearch'
  | 'cassandra'
  | 'dynamodb';

export type EdgeOperation = 'read' | 'write' | 'mixed';

export type HealthStatus = 'healthy' | 'warning' | 'critical';

export interface ArchNodeData extends Record<string, unknown> {
  label: string;
  kind: NodeKind;
  // Runtime / DB profile
  runtime?: RuntimeProfileId;
  dbType?: DbProfileId;
  // Scaling & capacity
  instances: number;
  vcpu: number; // per instance
  ramGb: number; // per instance
  networkMbps: number; // per instance
  maxConcurrency: number; // workers / max_connections / pool per instance
  // Latency & cost
  baseLatencyMs: number; // W0
  cpuCostMs: number; // pure CPU ms per request
  ramPerReqMb: number; // RAM overhead per concurrent request
  // Storage / DB specific
  maxIops?: number; // per instance
  diskWriteMbS?: number; // per instance
  workingSetGb?: number; // hot data size
  avgRowKb?: number; // average row size for writes
  batchSize?: number; // for ClickHouse / Queue batching
  // Cache specific
  cacheHitRatio?: number; // 0..1 (used when node is cache)
  // Client specific
  baseRps?: number; // optional override; usually driven by global slider
}

export interface ArchEdgeData extends Record<string, unknown> {
  trafficPercent: number; // 0..100
  fanOut: number; // e.g. 1, 2, 3
  payloadKb: number; // KB per request
  operation: EdgeOperation;
  label?: string;
}

export interface ResourceMetric {
  label: string;
  key: 'cpu' | 'ram' | 'network' | 'iops' | 'concurrency' | 'disk';
  utilization: number; // 0..1+ (can exceed 1 when overloaded)
  displayPercent: number; // 0..100 capped for bar
  usedText: string;
  limitText: string;
  status: HealthStatus;
}

export interface RuleWarning {
  id: string;
  nodeId: string;
  nodeLabel: string;
  severity: 'warning' | 'critical';
  category: 'network' | 'cpu' | 'ram' | 'concurrency' | 'disk' | 'database' | 'latency';
  title: string;
  metric: string;
  description: string;
  solutions: string[];
}

export interface NodeEvalResult {
  nodeId: string;
  inRps: number;
  readRps: number;
  writeRps: number;
  outRps: number;
  bandwidthMbS: number;
  bandwidthMbps: number;
  concurrencyL: number; // Little's Law L = λ * W
  baseLatencyMs: number;
  effectiveLatencyMs: number; // M/M/1 W = W0 / (1 - ρ)
  maxUtilization: number;
  status: HealthStatus;
  bottleneckKey: ResourceMetric['key'] | null;
  bottleneckLabel: string | null;
  metrics: ResourceMetric[];
  warnings: RuleWarning[];
}

export interface EdgeEvalResult {
  edgeId: string;
  rps: number;
  bandwidthMbps: number;
  status: HealthStatus;
}

export interface SimulationResult {
  effectiveRps: number;
  nodes: Record<string, NodeEvalResult>;
  edges: Record<string, EdgeEvalResult>;
  warnings: RuleWarning[];
  overallStatus: HealthStatus;
  criticalCount: number;
  warningCount: number;
}
