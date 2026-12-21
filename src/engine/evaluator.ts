import type { Edge, Node } from '@xyflow/react';
import type {
  ArchEdgeData,
  ArchNodeData,
  EdgeEvalResult,
  HealthStatus,
  NodeEvalResult,
  ResourceMetric,
  RuleWarning,
  SimulationResult,
} from './types';
import { evaluateRulesForNode } from './rules';
import { TRANSLATIONS, type Lang } from '../i18n';

export function statusFromUtilization(u: number): HealthStatus {
  if (u >= 0.95) return 'critical';
  if (u >= 0.7) return 'warning';
  return 'healthy';
}

function clampLatencyMs(baseMs: number, maxUtilization: number): number {
  if (maxUtilization <= 0.01) return baseMs;
  // M/M/1: W = W0 / (1 - ρ), clamped smoothly so graph stays readable
  const effectiveRho = Math.min(maxUtilization, 0.96);
  const w = baseMs / (1 - effectiveRho);
  if (maxUtilization >= 1) {
    // Extra penalty when completely saturated
    return w * (1 + (maxUtilization - 1) * 1.8);
  }
  return w;
}

function topoSort(nodes: Node<ArchNodeData>[], edges: Edge<ArchEdgeData>[]): string[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }

  for (const e of edges) {
    if (!adj.has(e.source) || !inDegree.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    order.push(curr);
    for (const next of adj.get(curr) ?? []) {
      const d = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, d);
      if (d === 0) queue.push(next);
    }
  }

  // Fallback for cyclic graphs: append remaining nodes
  if (order.length < nodes.length) {
    for (const n of nodes) {
      if (!order.includes(n.id)) order.push(n.id);
    }
  }
  return order;
}

export function evaluateArchitecture(
  nodes: Node<ArchNodeData>[],
  edges: Edge<ArchEdgeData>[],
  globalRps: number,
  peakMultiplier: number,
  lang: Lang = 'en'
): SimulationResult {
  const t = TRANSLATIONS[lang];
  const effectiveRps = Math.round(globalRps * peakMultiplier);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, Edge<ArchEdgeData>[]>();
  for (const n of nodes) outgoing.set(n.id, []);
  for (const e of edges) {
    if (outgoing.has(e.source)) outgoing.get(e.source)!.push(e);
  }

  const inRpsMap = new Map<string, number>();
  const readRpsMap = new Map<string, number>();
  const writeRpsMap = new Map<string, number>();
  const inBandwidthMbSMap = new Map<string, number>();

  for (const n of nodes) {
    if (n.data.kind === 'client') {
      const rps = n.data.baseRps !== undefined && n.data.baseRps > 0 ? n.data.baseRps * peakMultiplier : effectiveRps;
      inRpsMap.set(n.id, rps);
      readRpsMap.set(n.id, rps * 0.8);
      writeRpsMap.set(n.id, rps * 0.2);
    } else {
      inRpsMap.set(n.id, 0);
      readRpsMap.set(n.id, 0);
      writeRpsMap.set(n.id, 0);
    }
    inBandwidthMbSMap.set(n.id, 0);
  }

  const order = topoSort(nodes, edges);
  const edgeResults: Record<string, EdgeEvalResult> = {};
  const nodeResults: Record<string, NodeEvalResult> = {};
  const allWarnings: RuleWarning[] = [];

  // Pass 1: Propagate RPS and Bandwidth along DAG
  for (const nodeId of order) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    const data = node.data;
    const nodeInRps = inRpsMap.get(nodeId) ?? 0;

    // Cache hit ratio reduces downstream traffic leaving cache nodes
    const passThroughFactor =
      data.kind === 'cache' ? Math.max(0.02, 1 - (data.cacheHitRatio ?? 0.85)) : 1;

    const outEdges = outgoing.get(nodeId) ?? [];
    for (const edge of outEdges) {
      const eData = edge.data ?? {
        trafficPercent: 100,
        fanOut: 1,
        payloadKb: 10,
        operation: 'mixed',
      };
      const ratio = Math.max(0, Math.min(100, eData.trafficPercent)) / 100;
      const fanOut = Math.max(0.1, eData.fanOut);
      const edgeRps = nodeInRps * passThroughFactor * ratio * fanOut;
      const edgeMbS = (edgeRps * Math.max(0.1, eData.payloadKb)) / 1024;
      const edgeMbps = edgeMbS * 8;

      edgeResults[edge.id] = {
        edgeId: edge.id,
        rps: edgeRps,
        bandwidthMbps: edgeMbps,
        status: 'healthy',
      };

      const target = edge.target;
      inRpsMap.set(target, (inRpsMap.get(target) ?? 0) + edgeRps);
      inBandwidthMbSMap.set(target, (inBandwidthMbSMap.get(target) ?? 0) + edgeMbS);

      if (eData.operation === 'read') {
        readRpsMap.set(target, (readRpsMap.get(target) ?? 0) + edgeRps);
      } else if (eData.operation === 'write') {
        writeRpsMap.set(target, (writeRpsMap.get(target) ?? 0) + edgeRps);
      } else {
        readRpsMap.set(target, (readRpsMap.get(target) ?? 0) + edgeRps * 0.8);
        writeRpsMap.set(target, (writeRpsMap.get(target) ?? 0) + edgeRps * 0.2);
      }
    }
  }

  // Pass 2: Compute utilization, latency, Little's Law & rule warnings per node
  for (const node of nodes) {
    const data = node.data;
    const instances = Math.max(1, data.instances || 1);
    const inRps = inRpsMap.get(node.id) ?? 0;
    const readRps = readRpsMap.get(node.id) ?? 0;
    const writeRps = writeRpsMap.get(node.id) ?? 0;

    // Outgoing RPS & bandwidth
    const outEdges = outgoing.get(node.id) ?? [];
    let outRps = 0;
    let outBandwidthMbS = 0;
    for (const e of outEdges) {
      const er = edgeResults[e.id];
      if (er) {
        outRps += er.rps;
        outBandwidthMbS += er.bandwidthMbps / 8;
      }
    }

    const inBandwidthMbS = inBandwidthMbSMap.get(node.id) ?? 0;
    const bandwidthMbS = Math.max(inBandwidthMbS, outBandwidthMbS);
    const bandwidthMbps = bandwidthMbS * 8;

    const metrics: ResourceMetric[] = [];

    if (data.kind !== 'client') {
      // CPU utilization
      const totalVcpu = Math.max(0.5, data.vcpu * instances);
      const cpuSecondsPerSec = (inRps * Math.max(0.001, data.cpuCostMs)) / 1000;
      const cpuUtil = cpuSecondsPerSec / totalVcpu;
      metrics.push({
        label: 'CPU',
        key: 'cpu',
        utilization: cpuUtil,
        displayPercent: Math.min(100, Math.round(cpuUtil * 100)),
        usedText: `${cpuSecondsPerSec.toFixed(1)} vCPU`,
        limitText: `${totalVcpu} vCPU`,
        status: statusFromUtilization(cpuUtil),
      });

      // Network utilization
      const totalNetMbps = Math.max(10, data.networkMbps * instances);
      const netUtil = bandwidthMbps / totalNetMbps;
      metrics.push({
        label: t.metricLabels.network,
        key: 'network',
        utilization: netUtil,
        displayPercent: Math.min(100, Math.round(netUtil * 100)),
        usedText: `${Math.round(bandwidthMbps)} ${t.unitMbps}`,
        limitText: `${totalNetMbps} ${t.unitMbps}`,
        status: statusFromUtilization(netUtil),
      });

      // Database-specific metrics (Working set, Disk IOPS, Disk Write MB/s)
      if (data.kind === 'database' || data.kind === 'cache') {
        const totalRamGb = Math.max(0.5, data.ramGb * instances);
        const workingSetGb = Math.max(0.1, data.workingSetGb ?? totalRamGb * 0.5);
        // For cache, RAM grows slightly with RPS; for DB, compare workingSet vs RAM
        const ramUsedGb =
          data.kind === 'cache'
            ? workingSetGb + (inRps * 0.00005)
            : workingSetGb;
        const ramUtil = ramUsedGb / totalRamGb;
        metrics.push({
          label: 'RAM',
          key: 'ram',
          utilization: ramUtil,
          displayPercent: Math.min(100, Math.round(ramUtil * 100)),
          usedText: `${ramUsedGb.toFixed(1)} ГБ`,
          limitText: `${totalRamGb.toFixed(1)} ГБ`,
          status: statusFromUtilization(ramUtil),
        });

        if (data.kind === 'database' && data.dbType !== 'redis') {
          // If working set doesn't fit in RAM, reads spill to disk!
          const cacheMissFactor = Math.max(0.05, Math.min(1, 1 - totalRamGb / workingSetGb + 0.08));
          const readIops = readRps * cacheMissFactor * 1.5;
          const writeIops = writeRps * (data.dbType === 'clickhouse' ? 1 / Math.max(1, data.batchSize ?? 1) : 2.5);
          const usedIops = readIops + writeIops;
          const totalIops = Math.max(100, (data.maxIops ?? 3000) * instances);
          const iopsUtil = usedIops / totalIops;
          metrics.push({
            label: 'IOPS',
            key: 'iops',
            utilization: iopsUtil,
            displayPercent: Math.min(100, Math.round(iopsUtil * 100)),
            usedText: `${Math.round(usedIops)}`,
            limitText: `${totalIops}`,
            status: statusFromUtilization(iopsUtil),
          });

          const writeMbS = (writeRps * Math.max(0.5, data.avgRowKb ?? 4)) / 1024;
          const limitWriteMbS = Math.max(10, (data.diskWriteMbS ?? 150) * instances);
          const diskUtil = writeMbS / limitWriteMbS;
          if (writeRps > 0) {
            metrics.push({
              label: t.metricLabels.disk,
              key: 'disk',
              utilization: diskUtil,
              displayPercent: Math.min(100, Math.round(diskUtil * 100)),
              usedText: `${writeMbS.toFixed(1)} ${t.unitMbS}`,
              limitText: `${limitWriteMbS} ${t.unitMbS}`,
              status: statusFromUtilization(diskUtil),
            });
          }
        }
      }
    }

    // Little's Law & preliminary latency
    const baseLatencyMs = Math.max(0.5, data.baseLatencyMs || 5);
    const prelimMaxUtil = metrics.reduce((acc, m) => Math.max(acc, m.utilization), 0);
    const effectiveLatencyMs = data.kind === 'client' ? 0 : clampLatencyMs(baseLatencyMs, prelimMaxUtil);
    const concurrencyL = data.kind === 'client' ? 0 : inRps * (effectiveLatencyMs / 1000);

    if (data.kind !== 'client') {
      const totalConc = Math.max(1, data.maxConcurrency * instances);
      const concUtil = concurrencyL / totalConc;
      metrics.push({
        label: data.kind === 'database' ? t.metricLabels.dbPool : t.metricLabels.pool,
        key: 'concurrency',
        utilization: concUtil,
        displayPercent: Math.min(100, Math.round(concUtil * 100)),
        usedText: `${Math.round(concurrencyL)}`,
        limitText: `${totalConc}`,
        status: statusFromUtilization(concUtil),
      });

      // App service RAM = base overhead + concurrency * ramPerReqMb
      if (data.kind === 'service' || data.kind === 'loadBalancer' || data.kind === 'queue') {
        const totalRamMb = Math.max(128, data.ramGb * 1024 * instances);
        const usedRamMb = instances * 150 + concurrencyL * Math.max(0.05, data.ramPerReqMb);
        const ramUtil = usedRamMb / totalRamMb;
        metrics.push({
          label: 'RAM',
          key: 'ram',
          utilization: ramUtil,
          displayPercent: Math.min(100, Math.round(ramUtil * 100)),
          usedText: `${(usedRamMb / 1024).toFixed(2)} ГБ`,
          limitText: `${(totalRamMb / 1024).toFixed(1)} ГБ`,
          status: statusFromUtilization(ramUtil),
        });
      }
    }

    // Final bottleneck & status
    let maxUtilization = 0;
    let bottleneckKey: ResourceMetric['key'] | null = null;
    let bottleneckLabel: string | null = null;
    for (const m of metrics) {
      if (m.utilization > maxUtilization) {
        maxUtilization = m.utilization;
        bottleneckKey = m.key;
        bottleneckLabel = m.label;
      }
    }

    const finalLatencyMs =
      data.kind === 'client' ? 0 : clampLatencyMs(baseLatencyMs, maxUtilization);
    const status = data.kind === 'client' ? 'healthy' : statusFromUtilization(maxUtilization);

    const warnings =
      data.kind === 'client'
        ? []
        : evaluateRulesForNode(
            node.id,
            data,
            metrics,
            {
              inRps,
              readRps,
              writeRps,
              bandwidthMbps,
              concurrencyL,
              effectiveLatencyMs: finalLatencyMs,
              baseLatencyMs,
            },
            lang
          );

    allWarnings.push(...warnings);

    nodeResults[node.id] = {
      nodeId: node.id,
      inRps,
      readRps,
      writeRps,
      outRps,
      bandwidthMbS,
      bandwidthMbps,
      concurrencyL,
      baseLatencyMs,
      effectiveLatencyMs: finalLatencyMs,
      maxUtilization,
      status,
      bottleneckKey,
      bottleneckLabel,
      metrics,
      warnings,
    };
  }

  // Color edges based on target node status
  for (const edge of edges) {
    const er = edgeResults[edge.id];
    const targetRes = nodeResults[edge.target];
    if (er && targetRes) {
      er.status = targetRes.status;
    }
  }

  allWarnings.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === 'critical' ? -1 : 1;
  });

  const criticalCount = allWarnings.filter((w) => w.severity === 'critical').length;
  const warningCount = allWarnings.filter((w) => w.severity === 'warning').length;
  const overallStatus: HealthStatus =
    criticalCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'healthy';

  return {
    effectiveRps,
    nodes: nodeResults,
    edges: edgeResults,
    warnings: allWarnings,
    overallStatus,
    criticalCount,
    warningCount,
  };
}
