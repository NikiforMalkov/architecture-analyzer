import {
  AlertTriangle,
  CheckCircle2,
  OctagonAlert,
  SlidersHorizontal,
  Trash2,
  Lightbulb,
  ArrowRight,
  X,
} from 'lucide-react';
import { useArchStore } from '../store/useArchStore';
import { DB_PROFILES, RUNTIME_PROFILES } from '../engine/profiles';
import type { DbProfileId, EdgeOperation, RuntimeProfileId } from '../engine/types';
import { TRANSLATIONS } from '../i18n';

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max,
  unit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between text-[11px] text-slate-400">
        <span>{label}</span>
        {unit && <span className="text-slate-500">{unit}</span>}
      </div>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(min, Number(e.target.value)))}
        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-sky-500"
      />
    </label>
  );
}

export function InspectorPanel() {
  const {
    lang,
    nodes,
    edges,
    selectedNodeId,
    selectedEdgeId,
    simulation,
    selectNode,
    selectEdge,
    updateNodeData,
    updateEdgeData,
    deleteSelected,
  } = useArchStore();
  const t = TRANSLATIONS[lang];

  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : null;
  const selectedEdge = selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) : null;
  const nodeEval = selectedNode ? simulation.nodes[selectedNode.id] : null;
  const edgeEval = selectedEdge ? simulation.edges[selectedEdge.id] : null;

  // 1. Selected Node View
  if (selectedNode) {
    const d = selectedNode.data;
    return (
      <aside className="w-[340px] shrink-0 border-l border-slate-800/90 bg-slate-900/70 backdrop-blur-md flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-xs font-semibold text-slate-100 truncate">
              {t.inspectorNode(d.label)}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {d.kind !== 'client' && (
              <button
                onClick={deleteSelected}
                title={t.deleteNode}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => selectNode(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">{t.fieldName}</span>
            <input
              type="text"
              value={d.label}
              onChange={(e) => updateNodeData(selectedNode.id, { label: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </label>

          {/* Runtime profile selector */}
          {d.kind === 'service' && (
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{t.fieldRuntime}</span>
              <select
                value={d.runtime ?? 'nodejs'}
                onChange={(e) => {
                  const id = e.target.value as RuntimeProfileId;
                  const rt = RUNTIME_PROFILES[id];
                  updateNodeData(selectedNode.id, {
                    runtime: id,
                    ...rt.defaults,
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {Object.values(RUNTIME_PROFILES).map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name}
                  </option>
                ))}
              </select>
              {d.runtime && (
                <p className="text-[10.5px] text-slate-400 leading-snug pt-0.5">
                  {t.runtimeMeta[d.runtime]?.concurrencyModel ??
                    RUNTIME_PROFILES[d.runtime].concurrencyModel}{' '}
                  ·{' '}
                  {t.runtimeMeta[d.runtime]?.rpsPerVcpuHint ??
                    RUNTIME_PROFILES[d.runtime].rpsPerVcpuHint}
                </p>
              )}
            </label>
          )}

          {/* DB profile selector */}
          {(d.kind === 'database' || d.kind === 'cache') && (
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{t.fieldDbType}</span>
              <select
                value={d.dbType ?? 'postgres'}
                onChange={(e) => {
                  const id = e.target.value as DbProfileId;
                  const db = DB_PROFILES[id];
                  updateNodeData(selectedNode.id, {
                    dbType: id,
                    ...db.defaults,
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {Object.values(DB_PROFILES).map((db) => (
                  <option key={db.id} value={db.id}>
                    {db.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {d.kind === 'client' ? (
            <div className="text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl p-3">
              {t.clientInspectorHint}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label={t.fieldReplicas}
                value={d.instances}
                min={1}
                max={100}
                onChange={(v) => updateNodeData(selectedNode.id, { instances: Math.round(v) })}
              />
              <NumberField
                label={t.fieldVcpu}
                value={d.vcpu}
                min={1}
                max={128}
                onChange={(v) => updateNodeData(selectedNode.id, { vcpu: v })}
              />
              <NumberField
                label={t.fieldRam}
                value={d.ramGb}
                min={0.5}
                step={0.5}
                unit={t.unitGb}
                onChange={(v) => updateNodeData(selectedNode.id, { ramGb: v })}
              />
              <NumberField
                label={t.fieldNetwork}
                value={d.networkMbps}
                min={100}
                step={100}
                unit={t.unitMbps}
                onChange={(v) => updateNodeData(selectedNode.id, { networkMbps: v })}
              />
              <NumberField
                label={d.kind === 'database' ? t.fieldMaxConn : t.fieldPool}
                value={d.maxConcurrency}
                min={1}
                step={10}
                onChange={(v) => updateNodeData(selectedNode.id, { maxConcurrency: v })}
              />
              <NumberField
                label={t.fieldBaseLatency}
                value={d.baseLatencyMs}
                min={0.5}
                step={0.5}
                unit={t.unitMs}
                onChange={(v) => updateNodeData(selectedNode.id, { baseLatencyMs: v })}
              />
              <NumberField
                label={t.fieldCpuCost}
                value={d.cpuCostMs}
                min={0.01}
                step={0.05}
                unit={t.unitMs}
                onChange={(v) => updateNodeData(selectedNode.id, { cpuCostMs: v })}
              />
              {d.kind === 'cache' && (
                <NumberField
                  label={t.fieldCacheHit}
                  value={Math.round((d.cacheHitRatio ?? 0.85) * 100)}
                  min={0}
                  max={99}
                  unit="%"
                  onChange={(v) =>
                    updateNodeData(selectedNode.id, { cacheHitRatio: Math.min(0.99, v / 100) })
                  }
                />
              )}
              {(d.kind === 'database' || d.kind === 'cache') && (
                <NumberField
                  label={t.fieldWorkingSet}
                  value={d.workingSetGb ?? 4}
                  min={0.5}
                  step={1}
                  unit={t.unitGb}
                  onChange={(v) => updateNodeData(selectedNode.id, { workingSetGb: v })}
                />
              )}
              {d.kind === 'database' && d.dbType !== 'redis' && (
                <>
                  <NumberField
                    label={t.fieldIops}
                    value={d.maxIops ?? 3000}
                    min={100}
                    step={500}
                    onChange={(v) => updateNodeData(selectedNode.id, { maxIops: v })}
                  />
                  <NumberField
                    label={t.fieldDiskWrite}
                    value={d.diskWriteMbS ?? 150}
                    min={10}
                    step={10}
                    unit={t.unitMbS}
                    onChange={(v) => updateNodeData(selectedNode.id, { diskWriteMbS: v })}
                  />
                  {d.dbType === 'clickhouse' && (
                    <NumberField
                      label={t.fieldBatchSize}
                      value={d.batchSize ?? 50}
                      min={1}
                      step={50}
                      unit={t.unitRows}
                      onChange={(v) => updateNodeData(selectedNode.id, { batchSize: v })}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* Live Calculated Metrics */}
          {nodeEval && d.kind !== 'client' && (
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                {t.calcMetrics}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400">{t.metricReadWrite}</div>
                  <div className="text-slate-100 font-semibold tabular-nums mt-0.5">
                    {Math.round(nodeEval.readRps)} / {Math.round(nodeEval.writeRps)}
                  </div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400">{t.metricConcurrency}</div>
                  <div className="text-slate-100 font-semibold tabular-nums mt-0.5">
                    {Math.round(nodeEval.concurrencyL)}
                  </div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400">{t.metricNetwork}</div>
                  <div className="text-slate-100 font-semibold tabular-nums mt-0.5">
                    {Math.round(nodeEval.bandwidthMbps)} {t.unitMbps}
                  </div>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400">{t.metricLatency}</div>
                  <div className="text-slate-100 font-semibold tabular-nums mt-0.5">
                    {nodeEval.effectiveLatencyMs.toFixed(1)} {t.unitMs}
                  </div>
                </div>
              </div>

              {/* Warnings for this node */}
              {nodeEval.warnings.length > 0 && (
                <div className="space-y-2 pt-2">
                  {nodeEval.warnings.map((w) => (
                    <div
                      key={w.id}
                      className={`rounded-xl border p-3 space-y-1.5 ${
                        w.severity === 'critical'
                          ? 'bg-rose-500/10 border-rose-500/40'
                          : 'bg-amber-500/10 border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        {w.severity === 'critical' ? (
                          <OctagonAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span>{w.title}</span>
                      </div>
                      <div className="text-[11px] font-medium text-slate-300 tabular-nums">
                        {w.metric}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{w.description}</p>
                      <ul className="space-y-1 pt-1">
                        {w.solutions.map((sol, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-1.5 text-[11px] text-sky-200"
                          >
                            <Lightbulb className="w-3 h-3 text-sky-400 shrink-0 mt-0.5" />
                            <span>{sol}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    );
  }

  // 2. Selected Edge View
  if (selectedEdge) {
    const ed = selectedEdge.data ?? {
      trafficPercent: 100,
      fanOut: 1,
      payloadKb: 8,
      operation: 'mixed' as EdgeOperation,
    };
    return (
      <aside className="w-[340px] shrink-0 border-l border-slate-800/90 bg-slate-900/70 backdrop-blur-md flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-xs font-semibold text-slate-100 truncate">{t.inspectorEdge}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={deleteSelected}
              title={t.deleteEdge}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => selectEdge(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <NumberField
              label={t.fieldTrafficPercent}
              value={ed.trafficPercent}
              min={0}
              max={100}
              step={5}
              onChange={(v) =>
                updateEdgeData(selectedEdge.id, { trafficPercent: Math.min(100, v) })
              }
            />
            <NumberField
              label={t.fieldFanOut}
              value={ed.fanOut}
              min={0.1}
              step={0.5}
              unit="×"
              onChange={(v) => updateEdgeData(selectedEdge.id, { fanOut: v })}
            />
            <NumberField
              label={t.fieldPayload}
              value={ed.payloadKb}
              min={0.5}
              step={1}
              unit={t.unitKb}
              onChange={(v) => updateEdgeData(selectedEdge.id, { payloadKb: v })}
            />
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{t.fieldOperation}</span>
              <select
                value={ed.operation}
                onChange={(e) =>
                  updateEdgeData(selectedEdge.id, { operation: e.target.value as EdgeOperation })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
              >
                <option value="mixed">{t.opMixed}</option>
                <option value="read">{t.opRead}</option>
                <option value="write">{t.opWrite}</option>
              </select>
            </label>
          </div>

          {edgeEval && (
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">{t.edgeRpsFlow}</span>
                <span className="font-semibold text-slate-100 tabular-nums">
                  {Math.round(edgeEval.rps).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} RPS
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{t.edgeBandwidth}</span>
                <span className="font-semibold text-slate-100 tabular-nums">
                  {Math.round(edgeEval.bandwidthMbps)} {t.unitMbps}
                </span>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // 3. Default Overview: Rule Engine Recommendations
  return (
    <aside className="w-[340px] shrink-0 border-l border-slate-800/90 bg-slate-900/70 backdrop-blur-md flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-slate-100">{t.inspectorAnalysis}</h2>
        <span className="text-[11px] text-slate-400 tabular-nums">
          {t.recsCount(simulation.warnings.length)}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {simulation.warnings.length === 0 ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-xs font-semibold text-emerald-200">{t.healthyTitle}</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{t.healthyBody}</p>
          </div>
        ) : (
          simulation.warnings.map((w) => (
            <button
              key={w.id}
              onClick={() => selectNode(w.nodeId)}
              className={`w-full text-left rounded-xl border p-3 space-y-1.5 transition-all hover:scale-[1.01] ${
                w.severity === 'critical'
                  ? 'bg-rose-500/10 border-rose-500/40 hover:border-rose-400'
                  : 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  {w.severity === 'critical' ? (
                    <OctagonAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  <span>{w.title}</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-slate-300 font-medium">{w.nodeLabel}</span>
                <span className="text-slate-400 tabular-nums">{w.metric}</span>
              </div>
              <div className="pt-1 space-y-1">
                {w.solutions.slice(0, 2).map((sol, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[10.5px] text-sky-200">
                    <Lightbulb className="w-3 h-3 text-sky-400 shrink-0 mt-0.5" />
                    <span>{sol}</span>
                  </div>
                ))}
              </div>
            </button>
          ))
        )}

        <div className="pt-3 border-t border-slate-800/80 text-[10.5px] text-slate-500 leading-relaxed">
          {t.inspectorFooterHint}
        </div>
      </div>
    </aside>
  );
}
