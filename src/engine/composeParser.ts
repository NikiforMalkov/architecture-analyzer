import type { Edge, Node } from '@xyflow/react';
import type { ArchEdgeData, ArchNodeData, DbProfileId, NodeKind, RuntimeProfileId } from './types';
import { DB_PROFILES, RUNTIME_PROFILES } from './profiles';
import type { Lang } from '../i18n';

interface ParsedService {
  name: string;
  image?: string;
  build?: string;
  command?: string;
  ports: string[];
  dependsOn: string[];
  env: string[];
  cpus?: number;
  ramGb?: number;
  replicas?: number;
}

export interface ComposeImportSummary {
  servicesCount: number;
  edgesCount: number;
  warnings: string[];
}

export interface ComposeParseResult {
  nodes: Node<ArchNodeData>[];
  edges: Edge<ArchEdgeData>[];
  summary: ComposeImportSummary;
}

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

function unquote(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function getIndent(line: string): number {
  let i = 0;
  while (i < line.length && line[i] === ' ') i++;
  return i;
}

function parseMemoryToGb(raw: string): number | undefined {
  const m = unquote(raw).match(/^([0-9]+(?:\.[0-9]+)?)\s*([kmgKMG])?i?[bB]?$/);
  if (!m) return undefined;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  const unit = (m[2] ?? 'm').toLowerCase();
  if (unit === 'g') return Math.max(0.25, Math.round(num * 100) / 100);
  if (unit === 'm') return Math.max(0.25, Math.round((num / 1024) * 100) / 100);
  if (unit === 'k') return 0.25;
  return undefined;
}

function parseCpus(raw: string): number | undefined {
  const num = Number(unquote(raw));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.max(0.5, Math.round(num * 10) / 10);
}

function parseComposeYaml(text: string): ParsedService[] {
  const rawLines = text.replace(/\r\n/g, '\n').replace(/\t/g, '  ').split('\n');
  const lines = rawLines
    .map((raw) => {
      const noComment = stripComment(raw);
      return { indent: getIndent(noComment), content: noComment.trim() };
    })
    .filter((l) => l.content.length > 0);

  let inServices = false;
  let servicesIndent = -1;
  let serviceIndent = -1;
  let current: ParsedService | null = null;
  let currentSection: string | null = null;
  let sectionIndent = -1;
  let inDeployResourcesLimits = false;
  let limitsIndent = -1;

  const services: ParsedService[] = [];

  for (const line of lines) {
    const { indent, content } = line;

    // Top-level section switch
    if (!inServices) {
      if (content === 'services:' || content.startsWith('services:')) {
        inServices = true;
        servicesIndent = indent;
      }
      continue;
    }

    if (indent <= servicesIndent && !content.startsWith('-')) {
      // Left the services block
      break;
    }

    // Detect service name level
    if (serviceIndent === -1 && indent > servicesIndent && content.endsWith(':')) {
      serviceIndent = indent;
    }

    if (indent === serviceIndent && content.endsWith(':') && !content.startsWith('-')) {
      if (current) services.push(current);
      const name = unquote(content.slice(0, -1));
      current = {
        name,
        ports: [],
        dependsOn: [],
        env: [],
      };
      currentSection = null;
      sectionIndent = -1;
      inDeployResourcesLimits = false;
      limitsIndent = -1;
      continue;
    }

    if (!current || indent <= serviceIndent) continue;

    // Track section keys directly under a service
    const colonIdx = content.indexOf(':');
    const isListItem = content.startsWith('- ');

    if (!isListItem && colonIdx > 0) {
      const key = content.slice(0, colonIdx).trim();
      const val = content.slice(colonIdx + 1).trim();

      if (sectionIndent === -1 || indent <= sectionIndent) {
        currentSection = key;
        sectionIndent = indent;
        inDeployResourcesLimits = false;
        limitsIndent = -1;

        if (key === 'image' && val) {
          current.image = unquote(val);
        } else if (key === 'build' && val) {
          current.build = unquote(val);
        } else if (key === 'command' && val) {
          current.command = unquote(val);
        } else if (key === 'depends_on' && val.startsWith('[')) {
          const items = val
            .slice(1, -1)
            .split(',')
            .map((s) => unquote(s))
            .filter(Boolean);
          current.dependsOn.push(...items);
        } else if (key === 'ports' && val.startsWith('[')) {
          const items = val
            .slice(1, -1)
            .split(',')
            .map((s) => unquote(s))
            .filter(Boolean);
          current.ports.push(...items);
        }
        continue;
      }

      // Inside depends_on map form: `  db:\n    condition: service_healthy`
      if (currentSection === 'depends_on' && indent === sectionIndent + 2) {
        current.dependsOn.push(unquote(key));
        continue;
      }

      // Inside environment map form: `  DATABASE_URL: postgres://...`
      if (currentSection === 'environment') {
        current.env.push(`${key}=${unquote(val)}`);
        continue;
      }

      // Inside deploy block
      if (currentSection === 'deploy') {
        if (key === 'replicas' && val) {
          const rep = Number(unquote(val));
          if (Number.isFinite(rep) && rep >= 1) current.replicas = Math.round(rep);
        } else if (key === 'limits') {
          inDeployResourcesLimits = true;
          limitsIndent = indent;
        } else if (inDeployResourcesLimits && indent > limitsIndent) {
          if (key === 'cpus' && val) current.cpus = parseCpus(val);
          if (key === 'memory' && val) current.ramGb = parseMemoryToGb(val);
        } else if (inDeployResourcesLimits && indent <= limitsIndent && key !== 'limits') {
          inDeployResourcesLimits = false;
        }
        continue;
      }
    }

    if (isListItem && currentSection) {
      const item = unquote(content.slice(2));
      if (currentSection === 'depends_on') {
        current.dependsOn.push(item);
      } else if (currentSection === 'ports') {
        current.ports.push(item);
      } else if (currentSection === 'environment') {
        current.env.push(item);
      }
    }
  }

  if (current) services.push(current);
  return services;
}

function classifyService(svc: ParsedService): {
  kind: NodeKind;
  dbType?: DbProfileId;
  runtime?: RuntimeProfileId;
} {
  const hay = `${svc.image ?? ''} ${svc.name} ${svc.command ?? ''}`.toLowerCase();

  // Load balancers / reverse proxies
  if (/(nginx|haproxy|traefik|caddy|envoy)/.test(hay)) {
    return { kind: 'loadBalancer' };
  }

  // Caches
  if (/(redis|valkey|memcached|dragonfly|keydb)/.test(hay)) {
    return { kind: 'cache', dbType: 'redis' };
  }

  // Queues / brokers
  if (/(kafka|redpanda|rabbitmq|nats|activemq|pulsar|zookeeper)/.test(hay)) {
    return { kind: 'queue' };
  }

  // Databases
  if (/(postgres|postgis|timescale|pgvector|supabase\/postgres)/.test(hay)) {
    return { kind: 'database', dbType: 'postgres' };
  }
  if (/mariadb/.test(hay)) return { kind: 'database', dbType: 'mariadb' };
  if (/mysql/.test(hay)) return { kind: 'database', dbType: 'mysql' };
  if (/clickhouse/.test(hay)) return { kind: 'database', dbType: 'clickhouse' };
  if (/(mongo|mongodb)/.test(hay)) return { kind: 'database', dbType: 'mongodb' };
  if (/(elasticsearch|opensearch|elastic)/.test(hay)) {
    return { kind: 'database', dbType: 'elasticsearch' };
  }
  if (/cassandra/.test(hay)) return { kind: 'database', dbType: 'cassandra' };
  if (/dynamodb/.test(hay)) return { kind: 'database', dbType: 'dynamodb' };
  if (/(mssql|sqlserver)/.test(hay)) return { kind: 'database', dbType: 'mssql' };
  if (/cockroach/.test(hay)) return { kind: 'database', dbType: 'cockroachdb' };

  // App runtime heuristic
  let runtime: RuntimeProfileId = 'nodejs';
  if (/(golang|\bgo\b|gin|fiber)/.test(hay)) runtime = 'go';
  else if (/celery/.test(hay)) runtime = 'python-celery';
  else if (/litestar/.test(hay)) runtime = 'python-litestar';
  else if (/fastapi|uvicorn/.test(hay)) runtime = 'python-async';
  else if (/django|gunicorn/.test(hay)) runtime = 'python-sync';
  else if (/flask/.test(hay)) runtime = 'python-flask';
  else if (/python/.test(hay)) runtime = 'python-async';
  else if (/laravel/.test(hay)) runtime = 'php-laravel';
  else if (/symfony/.test(hay)) runtime = 'php-symfony';
  else if (/yii/.test(hay)) runtime = 'php-yii2';
  else if (/apache.*php|mod_php/.test(hay)) runtime = 'php-apache';
  else if (/php/.test(hay)) runtime = 'php-fpm';
  else if (/nest/.test(hay)) runtime = 'nodejs-nestjs';
  else if (/express/.test(hay)) runtime = 'nodejs-express';

  return { kind: 'service', runtime };
}

function buildNodeData(svc: ParsedService): ArchNodeData {
  const { kind, dbType, runtime } = classifyService(svc);
  const instances = svc.replicas ?? 1;

  if (kind === 'loadBalancer') {
    return {
      label: svc.name,
      kind: 'loadBalancer',
      instances,
      vcpu: svc.cpus ?? 2,
      ramGb: svc.ramGb ?? 2,
      networkMbps: 1000,
      maxConcurrency: 10000,
      baseLatencyMs: 1.5,
      cpuCostMs: 0.08,
      ramPerReqMb: 0.05,
    };
  }

  if (kind === 'cache') {
    const db = DB_PROFILES.redis;
    return {
      label: svc.name,
      kind: 'cache',
      dbType: 'redis',
      instances,
      vcpu: svc.cpus ?? 2,
      ramGb: svc.ramGb ?? db.defaults.ramGb,
      networkMbps: db.defaults.networkMbps,
      maxConcurrency: db.defaults.maxConcurrency,
      baseLatencyMs: db.defaults.baseLatencyMs,
      cpuCostMs: db.defaults.cpuCostMs,
      ramPerReqMb: 0.1,
      workingSetGb: 4,
      cacheHitRatio: 0.85,
    };
  }

  if (kind === 'queue') {
    return {
      label: svc.name,
      kind: 'queue',
      instances,
      vcpu: svc.cpus ?? 2,
      ramGb: svc.ramGb ?? 4,
      networkMbps: 1000,
      maxConcurrency: 5000,
      baseLatencyMs: 3,
      cpuCostMs: 0.06,
      ramPerReqMb: 0.2,
    };
  }

  if (kind === 'database') {
    const db = DB_PROFILES[dbType ?? 'postgres'];
    return {
      label: svc.name,
      kind: 'database',
      dbType: db.id,
      instances,
      vcpu: svc.cpus ?? 4,
      ramGb: svc.ramGb ?? db.defaults.ramGb,
      networkMbps: db.defaults.networkMbps,
      maxConcurrency: db.defaults.maxConcurrency,
      baseLatencyMs: db.defaults.baseLatencyMs,
      cpuCostMs: db.defaults.cpuCostMs,
      ramPerReqMb: 4,
      maxIops: db.defaults.maxIops,
      diskWriteMbS: db.defaults.diskWriteMbS,
      workingSetGb: db.defaults.workingSetGb,
      avgRowKb: db.defaults.avgRowKb,
      batchSize: db.defaults.batchSize,
    };
  }

  const rt = RUNTIME_PROFILES[runtime ?? 'nodejs'];
  return {
    label: svc.name,
    kind: 'service',
    runtime: rt.id,
    instances,
    vcpu: svc.cpus ?? 2,
    ramGb: svc.ramGb ?? 4,
    networkMbps: 1000,
    ...rt.defaults,
  };
}

function layerForKind(kind: NodeKind): number {
  switch (kind) {
    case 'client':
      return 0;
    case 'loadBalancer':
      return 1;
    case 'service':
      return 2;
    case 'cache':
    case 'queue':
      return 3;
    case 'database':
    case 'externalApi':
      return 4;
  }
}

export function parseDockerCompose(yamlText: string, lang: Lang): ComposeParseResult {
  const warnings: string[] = [];
  const parsed = parseComposeYaml(yamlText);

  if (parsed.length === 0) {
    throw new Error(
      lang === 'ru'
        ? 'Не найдена секция services: или в ней нет ни одного сервиса.'
        : 'No services found under the services: section.'
    );
  }

  const nameSet = new Set(parsed.map((s) => s.name));
  const nodeMap = new Map<string, Node<ArchNodeData>>();

  // Create nodes grouped by layer for clean layout
  const layerBuckets = new Map<number, Node<ArchNodeData>[]>();
  const addToLayer = (node: Node<ArchNodeData>) => {
    const layer = layerForKind(node.data.kind);
    const list = layerBuckets.get(layer) ?? [];
    list.push(node);
    layerBuckets.set(layer, list);
  };

  const clientNode: Node<ArchNodeData> = {
    id: 'client',
    type: 'archNode',
    position: { x: 40, y: 200 },
    data: {
      label: lang === 'ru' ? 'Клиенты' : 'Clients',
      kind: 'client',
      instances: 1,
      vcpu: 1,
      ramGb: 1,
      networkMbps: 10000,
      maxConcurrency: 10000,
      baseLatencyMs: 0,
      cpuCostMs: 0,
      ramPerReqMb: 0,
    },
  };
  addToLayer(clientNode);

  for (const svc of parsed) {
    const data = buildNodeData(svc);
    const node: Node<ArchNodeData> = {
      id: svc.name,
      type: 'archNode',
      position: { x: 0, y: 0 },
      data,
    };
    nodeMap.set(svc.name, node);
    addToLayer(node);
  }

  // Assign positions by layer
  const X_GAP = 320;
  const Y_GAP = 185;
  const maxRows = Math.max(...Array.from(layerBuckets.values()).map((l) => l.length), 1);

  for (const [layer, list] of layerBuckets.entries()) {
    const totalHeight = (list.length - 1) * Y_GAP;
    const centerOffset = ((maxRows - 1) * Y_GAP - totalHeight) / 2;
    list.forEach((node, idx) => {
      node.position = {
        x: 60 + layer * X_GAP,
        y: 80 + centerOffset + idx * Y_GAP,
      };
    });
  }

  const allNodes: Node<ArchNodeData>[] = [clientNode, ...Array.from(nodeMap.values())];

  // Build edges from depends_on + env host references
  const edgeKeys = new Set<string>();
  const edges: Edge<ArchEdgeData>[] = [];
  const incomingCount = new Map<string, number>();

  const pushEdge = (source: string, target: string) => {
    if (source === target) return;
    const key = `${source}->${target}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    incomingCount.set(target, (incomingCount.get(target) ?? 0) + 1);

    const targetKind = nodeMap.get(target)?.data.kind;
    const operation: ArchEdgeData['operation'] =
      targetKind === 'cache' ? 'read' : targetKind === 'queue' ? 'write' : 'mixed';

    edges.push({
      id: `e-${source}-${target}`,
      source,
      target,
      type: 'trafficEdge',
      data: {
        trafficPercent: 100,
        fanOut: 1,
        payloadKb: targetKind === 'database' ? 8 : 16,
        operation,
      },
    });
  };

  for (const svc of parsed) {
    for (const dep of svc.dependsOn) {
      if (nameSet.has(dep)) {
        pushEdge(svc.name, dep);
      }
    }

    // Heuristic: scan environment values for other service names
    const envJoined = svc.env.join(' ');
    for (const other of parsed) {
      if (other.name === svc.name) continue;
      if (other.name.length < 2) continue;
      const escaped = other.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const hostRe = new RegExp(`(?:@|//|=|:)${escaped}(?:[:/\\s,"']|$)`, 'i');
      if (hostRe.test(envJoined)) {
        pushEdge(svc.name, other.name);
      }
    }
  }

  // Connect client to entry points (load balancers first, otherwise exposed services / roots)
  const lbs = parsed.filter((s) => nodeMap.get(s.name)?.data.kind === 'loadBalancer');
  if (lbs.length > 0) {
    lbs.forEach((lb) => pushEdge('client', lb.name));
  } else {
    const entryServices = parsed.filter((s) => {
      const kind = nodeMap.get(s.name)?.data.kind;
      if (kind !== 'service') return false;
      return s.ports.length > 0 || (incomingCount.get(s.name) ?? 0) === 0;
    });
    if (entryServices.length > 0) {
      entryServices.forEach((s) => pushEdge('client', s.name));
    } else {
      const firstSvc = parsed[0];
      if (firstSvc) pushEdge('client', firstSvc.name);
    }
  }

  if (parsed.some((s) => s.build && !s.image)) {
    warnings.push(
      lang === 'ru'
        ? 'Некоторые сервисы собираются через build: — проверьте их рантайм-профиль в инспекторе.'
        : 'Some services use build: — verify their runtime profile in the inspector.'
    );
  }

  return {
    nodes: allNodes,
    edges,
    summary: {
      servicesCount: parsed.length,
      edgesCount: edges.length,
      warnings,
    },
  };
}
