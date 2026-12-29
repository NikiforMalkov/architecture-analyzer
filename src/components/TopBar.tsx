import { Activity, AlertTriangle, CheckCircle2, FileCode2, FileJson, OctagonAlert, Plus } from 'lucide-react';
import { useArchStore } from '../store/useArchStore';
import { PRESETS } from '../engine/presets';
import type { NodeKind } from '../engine/types';
import { useState } from 'react';
import { TRANSLATIONS } from '../i18n';
import { ImportComposeModal } from './ImportComposeModal';
import { ImportOpenApiModal } from './ImportOpenApiModal';

const ADD_NODE_KINDS: NodeKind[] = [
  'service',
  'database',
  'cache',
  'queue',
  'loadBalancer',
  'externalApi',
];

export function TopBar() {
  const {
    lang,
    setLang,
    activePresetId,
    loadPreset,
    globalRps,
    setGlobalRps,
    globalPayloadKb,
    setGlobalPayloadKb,
    peakMultiplier,
    setPeakMultiplier,
    simulation,
    addNode,
  } = useArchStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [openApiOpen, setOpenApiOpen] = useState(false);
  const t = TRANSLATIONS[lang];

  return (
    <header className="h-16 shrink-0 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md px-4 flex items-center justify-between gap-4 z-20">
      {/* Brand + Preset selector */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-sm font-bold text-slate-100 tracking-tight">ArchSim</div>
            <div className="text-[10px] text-slate-400">{t.appSubtitle}</div>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800 hidden md:block" />

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {PRESETS.map((p) => {
            const active = p.id === activePresetId;
            const meta = t.presetMeta[p.id];
            return (
              <button
                key={p.id}
                onClick={() => loadPreset(p.id)}
                title={meta?.description ?? p.description}
                className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-all border ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {meta?.name ?? p.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Global RPS slider + Peak multiplier */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">{t.loadLabel}</span>
            <span className="text-xs font-bold text-sky-300 tabular-nums w-20">
              {simulation.effectiveRps.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} RPS
            </span>
          </div>
          <input
            type="range"
            min={100}
            max={15000}
            step={100}
            value={globalRps}
            onChange={(e) => setGlobalRps(Number(e.target.value))}
            className="w-28 md:w-36 accent-sky-500 cursor-pointer"
          />
          <div className="flex items-center gap-1 pl-1 border-l border-slate-800">
            {[1, 3, 5].map((m) => (
              <button
                key={m}
                onClick={() => setPeakMultiplier(m)}
                title={m === 1 ? t.peakAvgTitle : t.peakMultTitle(m)}
                className={`px-1.5 py-0.5 rounded text-[10.5px] font-semibold transition-colors ${
                  peakMultiplier === m
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                ×{m}
              </button>
            ))}
          </div>
        </div>

        {/* Global Payload control for network forecasting */}
        <div className="hidden lg:flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">
              {t.payloadLabel}
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0.5}
                step={1}
                value={globalPayloadKb}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v >= 0.1) setGlobalPayloadKb(v);
                }}
                className="w-16 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-bold text-emerald-300 tabular-nums focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10.5px] font-medium text-slate-400">{t.unitKb}</span>
            </div>
          </div>
          <input
            type="range"
            min={1}
            max={250}
            step={1}
            value={Math.min(globalPayloadKb, 250)}
            onChange={(e) => setGlobalPayloadKb(Number(e.target.value))}
            className="w-20 accent-emerald-500 cursor-pointer"
          />
        </div>

        {/* Import docker-compose.yml */}
        <button
          onClick={() => setComposeOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-xs font-medium text-slate-200 transition-colors"
          title={lang === 'ru' ? 'Импорт docker-compose.yml' : 'Import docker-compose.yml'}
        >
          <FileCode2 className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden lg:inline">Compose</span>
        </button>

        {/* Import OpenAPI / Swagger */}
        <button
          onClick={() => setOpenApiOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-500/60 text-xs font-medium text-slate-200 transition-colors"
          title={lang === 'ru' ? 'Профиль трафика из OpenAPI / Swagger' : 'Traffic profile from OpenAPI / Swagger'}
        >
          <FileJson className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden lg:inline">OpenAPI</span>
        </button>

        {/* Add Node Dropdown */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-xs font-medium text-slate-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t.addNode}</span>
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-44 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-1 z-20">
                {ADD_NODE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    onClick={() => {
                      addNode(kind);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    + {t.nodeOptions[kind]}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Language Toggle */}
        <button
          onClick={() => setLang(lang === 'ru' ? 'en' : 'ru')}
          className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-500/60 text-[11px] font-bold text-slate-200 transition-colors uppercase"
          title="Switch language / Сменить язык"
        >
          {lang === 'ru' ? 'EN' : 'RU'}
        </button>

        {/* Health Status Pill */}
        <div
          className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold ${
            simulation.overallStatus === 'critical'
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              : simulation.overallStatus === 'warning'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
          }`}
        >
          {simulation.overallStatus === 'critical' ? (
            <OctagonAlert className="w-3.5 h-3.5" />
          ) : simulation.overallStatus === 'warning' ? (
            <AlertTriangle className="w-3.5 h-3.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
          <span>
            {simulation.criticalCount > 0
              ? t.statusCrit(simulation.criticalCount)
              : simulation.warningCount > 0
                ? t.statusWarn(simulation.warningCount)
                : t.statusOk}
          </span>
        </div>
      </div>
      <ImportComposeModal open={composeOpen} onClose={() => setComposeOpen(false)} />
      <ImportOpenApiModal open={openApiOpen} onClose={() => setOpenApiOpen(false)} />
    </header>
  );
}
