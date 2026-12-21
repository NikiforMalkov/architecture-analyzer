import { memo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import {
  Users,
  Network,
  Cpu,
  Zap,
  Layers,
  Database,
  Globe,
  AlertTriangle,
  OctagonAlert,
} from 'lucide-react';
import type { ArchNodeData, HealthStatus, NodeKind } from '../engine/types';
import { useArchStore } from '../store/useArchStore';
import { DB_PROFILES, RUNTIME_PROFILES } from '../engine/profiles';
import { TRANSLATIONS } from '../i18n';

const KIND_ICON: Record<NodeKind, typeof Users> = {
  client: Users,
  loadBalancer: Network,
  service: Cpu,
  cache: Zap,
  queue: Layers,
  database: Database,
  externalApi: Globe,
};

const KIND_BADGE: Record<NodeKind, string> = {
  client: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
  loadBalancer: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30',
  service: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
  cache: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
  queue: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
  database: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
  externalApi: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
};

const STATUS_BORDER: Record<HealthStatus, string> = {
  healthy: 'border-slate-700/80 shadow-slate-950/60',
  warning: 'border-amber-500/80 shadow-[0_0_24px_-4px_rgba(245,158,11,0.35)]',
  critical: 'border-rose-500 shadow-[0_0_28px_-4px_rgba(244,63,94,0.5)]',
};

const BAR_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  warning: 'bg-amber-400',
  critical: 'bg-rose-500',
};

function formatRps(val: number): string {
  if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
  return `${Math.round(val)}`;
}

function formatLatency(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  if (ms >= 100) return `${Math.round(ms)}ms`;
  return `${ms.toFixed(1)}ms`;
}

export const ArchNode = memo(({ id, data, selected }: NodeProps<Node<ArchNodeData>>) => {
  const result = useArchStore((s) => s.simulation.nodes[id]);
  const lang = useArchStore((s) => s.lang);
  const t = TRANSLATIONS[lang];
  const Icon = KIND_ICON[data.kind];
  const status: HealthStatus = result?.status ?? 'healthy';

  const subtitle =
    data.kind === 'service' && data.runtime
      ? `${RUNTIME_PROFILES[data.runtime].shortName} · ×${data.instances}`
      : (data.kind === 'database' || data.kind === 'cache') && data.dbType
        ? `${DB_PROFILES[data.dbType].shortName} · ×${data.instances}`
        : data.kind === 'client'
          ? t.clientSubtitle
          : `${data.vcpu} vCPU · ×${data.instances}`;

  const topMetrics = result?.metrics.slice(0, 4) ?? [];

  return (
    <div
      className={`w-[228px] rounded-xl border bg-slate-900/95 backdrop-blur-md transition-all duration-200 ${
        STATUS_BORDER[status]
      } ${selected ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950' : ''}`}
    >
      {data.kind !== 'client' && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-2.5 !h-2.5 !bg-slate-400 !border-2 !border-slate-900 hover:!bg-sky-400"
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5 pb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`p-1.5 rounded-lg border shrink-0 ${KIND_BADGE[data.kind]}`}>
            <Icon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[12.5px] font-semibold text-slate-100 truncate leading-tight">
              {data.label}
            </div>
            <div className="text-[10.5px] text-slate-400 truncate mt-0.5">{subtitle}</div>
          </div>
        </div>
        {status === 'critical' && (
          <OctagonAlert className="w-4 h-4 text-rose-400 shrink-0 animate-pulse" />
        )}
        {status === 'warning' && (
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        )}
      </div>

      {/* Live Metrics */}
      <div className="px-3 py-2 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400">
            RPS:{' '}
            <strong className="text-slate-100 font-semibold tabular-nums">
              {result ? formatRps(result.inRps) : '0'}
            </strong>
          </span>
          {data.kind !== 'client' && result && (
            <span
              className={`font-medium tabular-nums ${
                result.effectiveLatencyMs > result.baseLatencyMs * 2.5
                  ? 'text-rose-400'
                  : result.effectiveLatencyMs > result.baseLatencyMs * 1.4
                    ? 'text-amber-300'
                    : 'text-slate-300'
              }`}
              title={t.latencyTooltip}
            >
              W: {formatLatency(result.effectiveLatencyMs)}
            </span>
          )}
        </div>

        {data.kind === 'client' ? (
          <div className="text-[10.5px] text-slate-400 bg-slate-800/50 rounded-md px-2 py-1">
            {t.clientCardHint}
          </div>
        ) : (
          <div className="space-y-1.5">
            {topMetrics.map((m) => (
              <div key={m.key} className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">{m.label}</span>
                  <span
                    className={`tabular-nums font-medium ${
                      m.status === 'critical'
                        ? 'text-rose-400'
                        : m.status === 'warning'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {Math.round(m.utilization * 100)}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${BAR_COLOR[m.status]}`}
                    style={{ width: `${m.displayPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {result && data.kind === 'cache' && (
          <div className="text-[10px] text-amber-300/90 flex justify-between pt-0.5 border-t border-slate-800/70">
            <span>Cache Hit</span>
            <span className="font-semibold tabular-nums">
              {Math.round((data.cacheHitRatio ?? 0.85) * 100)}%
            </span>
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-sky-400 !border-2 !border-slate-900 hover:!bg-sky-300"
      />
    </div>
  );
});
ArchNode.displayName = 'ArchNode';
