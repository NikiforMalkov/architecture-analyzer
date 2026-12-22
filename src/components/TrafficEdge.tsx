import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import type { ArchEdgeData, HealthStatus } from '../engine/types';
import { useArchStore } from '../store/useArchStore';

const STROKE_COLOR: Record<HealthStatus, string> = {
  healthy: '#38bdf8',
  warning: '#f59e0b',
  critical: '#f43f5e',
};

const LABEL_BORDER: Record<HealthStatus, string> = {
  healthy: 'border-slate-700 text-slate-200',
  warning: 'border-amber-500/70 text-amber-200',
  critical: 'border-rose-500/80 text-rose-200',
};

function formatRps(val: number): string {
  if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
  return `${Math.round(val)}`;
}

export const TrafficEdge = memo(
  ({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
    selected,
  }: EdgeProps<Edge<ArchEdgeData>>) => {
    const evalRes = useArchStore((s) => s.simulation.edges[id]);
    const status: HealthStatus = evalRes?.status ?? 'healthy';
    const rps = evalRes?.rps ?? 0;

    const [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 12,
    });

    const animClass =
      status === 'critical'
        ? 'edge-animated-critical'
        : rps >= 2000
          ? 'edge-animated-fast'
          : 'edge-animated-flow';

    const opShort =
      data?.operation === 'read' ? 'R' : data?.operation === 'write' ? 'W' : 'R/W';

    return (
      <>
        <BaseEdge
          id={id}
          path={edgePath}
          style={{
            stroke: selected ? '#e0f2fe' : STROKE_COLOR[status],
            strokeWidth: selected ? 3 : status === 'critical' ? 2.5 : 2,
            opacity: rps <= 0 ? 0.35 : 0.9,
          }}
          className={rps > 0 ? animClass : undefined}
        />
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`nodrag nopan whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-900/95 border shadow-md tabular-nums cursor-pointer transition-all z-10 hover:z-20 ${
              LABEL_BORDER[status]
            } ${selected ? 'ring-2 ring-sky-400 scale-105 z-20' : 'hover:scale-105'}`}
          >
            <span>{formatRps(rps)} RPS</span>
            <span className="text-slate-500 mx-1">·</span>
            <span className="text-emerald-300/90">{data?.payloadKb ?? 8} KB</span>
            <span className="text-slate-500 mx-1">·</span>
            <span className="text-slate-400">
              {data?.fanOut && data.fanOut > 1 ? `×${data.fanOut} ` : ''}
              {opShort}
            </span>
          </div>
        </EdgeLabelRenderer>
      </>
    );
  }
);
TrafficEdge.displayName = 'TrafficEdge';
