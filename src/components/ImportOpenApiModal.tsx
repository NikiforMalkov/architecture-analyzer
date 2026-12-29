import { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { FileJson, Upload, X, AlertCircle, CheckCircle2, Sparkles, Link2, Loader2 } from 'lucide-react';
import {
  computeWeightedProfile,
  parseOpenApiSpec,
  type OpenApiGroup,
} from '../engine/openapiParser';
import { useArchStore } from '../store/useArchStore';

const SAMPLE_OPENAPI = `openapi: 3.0.3
info:
  title: E-Commerce API
  version: 1.0.0
paths:
  /health:
    get:
      tags: [system]
      responses:
        "200":
          description: ok
  /api/v1/feed:
    get:
      tags: [feed]
      responses:
        "200":
          description: list of products
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    id: { type: integer }
                    title: { type: string }
                    price: { type: number }
                    imageUrl: { type: string }
  /api/v1/products/{id}:
    get:
      tags: [feed]
      responses:
        "200":
          description: product detail
          content:
            application/json:
              schema:
                type: object
                properties:
                  id: { type: integer }
                  title: { type: string }
                  description: { type: string }
  /api/v1/orders:
    post:
      tags: [orders]
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                items: { type: array }
                address: { type: string }
      responses:
        "201":
          description: created
  /api/v1/orders/{id}:
    get:
      tags: [orders]
      responses:
        "200":
          description: order detail
    patch:
      tags: [orders]
      responses:
        "200":
          description: updated
  /api/v1/admin/reports/export:
    post:
      tags: [admin]
      responses:
        "200":
          description: csv export file
`;

interface ImportOpenApiModalProps {
  open: boolean;
  onClose: () => void;
}

export function ImportOpenApiModal({ open, onClose }: ImportOpenApiModalProps) {
  const { lang, applyTrafficProfile } = useArchStore();
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customWeights, setCustomWeights] = useState<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isRu = lang === 'ru';

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return parseOpenApiSpec(text, lang);
    } catch {
      return null;
    }
  }, [text, lang]);

  const effectiveGroups: OpenApiGroup[] = useMemo(() => {
    if (!parsed) return [];
    return parsed.groups.map((g) => ({
      ...g,
      weightPercent: customWeights[g.name] ?? g.weightPercent,
    }));
  }, [parsed, customWeights]);

  const profile = useMemo(
    () => (effectiveGroups.length > 0 ? computeWeightedProfile(effectiveGroups) : null),
    [effectiveGroups]
  );

  if (!open) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setText(content);
      setCustomWeights({});
      setError(null);
    };
    reader.readAsText(file);
  };

  const handleFetchUrl = async () => {
    const target = url.trim();
    if (!target) return;
    setLoadingUrl(true);
    setError(null);
    try {
      const res = await fetch(target);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const content = await res.text();
      setText(content);
      setCustomWeights({});
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        isRu
          ? `Не удалось загрузить URL (${msg}). Убедитесь, что сервер разрешает CORS.`
          : `Failed to fetch URL (${msg}). Make sure the server allows CORS.`
      );
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleApply = () => {
    if (!text.trim()) {
      setError(
        isRu
          ? 'Вставьте openapi.yaml / openapi.json или загрузите файл.'
          : 'Paste openapi.yaml / openapi.json or upload a file.'
      );
      return;
    }
    try {
      const result = parsed ?? parseOpenApiSpec(text, lang);
      const groups = result.groups.map((g) => ({
        ...g,
        weightPercent: customWeights[g.name] ?? g.weightPercent,
      }));
      const weighted = computeWeightedProfile(groups);
      applyTrafficProfile(weighted.avgPayloadKb, weighted.readRatio);
      setError(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <FileJson className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                {isRu ? 'Профиль трафика из OpenAPI / Swagger' : 'Traffic profile from OpenAPI / Swagger'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isRu
                  ? 'Группирует роуты по тегам, оценивает Read/Write и средний payload'
                  : 'Groups endpoints by tag, estimates Read/Write ratio and average payload'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".yml,.yaml,.json,application/json,text/yaml"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                {isRu ? 'Загрузить файл' : 'Upload file'}
              </button>
              <button
                onClick={() => {
                  setText(SAMPLE_OPENAPI);
                  setCustomWeights({});
                  setError(null);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isRu ? 'Пример' : 'Load sample'}
              </button>
            </div>

            {parsed && profile && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {parsed.totalEndpoints} {isRu ? 'роут.' : 'ep'} · R/W{' '}
                  {Math.round(profile.readRatio * 100)}/{Math.round((1 - profile.readRatio) * 100)}%
                  · ~{profile.avgPayloadKb} KB
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFetchUrl();
                }}
                placeholder="https://example.com/openapi.yaml"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-xs text-slate-200 placeholder:text-slate-600"
              />
            </div>
            <button
              onClick={handleFetchUrl}
              disabled={loadingUrl || !url.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-xs font-medium text-slate-200 transition-colors shrink-0"
            >
              {loadingUrl && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isRu ? 'Загрузить' : 'Fetch'}
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setCustomWeights({});
              setError(null);
            }}
            spellCheck={false}
            placeholder={
              isRu
                ? 'Вставьте содержимое openapi.yaml или openapi.json...'
                : 'Paste your openapi.yaml or openapi.json content...'
            }
            className="w-full h-44 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500/60 focus:outline-none p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 resize-none"
          />

          {/* Detected groups with traffic weight sliders */}
          {effectiveGroups.length > 0 && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                <span>{isRu ? 'Вес трафика по группам (тегам)' : 'Traffic weight by tag'}</span>
                <span className="text-slate-500">
                  {isRu ? 'подвиньте ползунки для горячих роутов' : 'drag sliders for hot routes'}
                </span>
              </div>
              <div className="space-y-2">
                {effectiveGroups.map((g) => (
                  <div
                    key={g.name}
                    className="flex items-center gap-3 text-xs bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    <div className="min-w-0 w-36">
                      <div className="font-semibold text-slate-200 truncate">{g.name}</div>
                      <div className="text-[10px] text-slate-500">
                        R:{g.readCount} / W:{g.writeCount} · ~{g.avgPayloadKb} KB
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={g.weightPercent}
                      onChange={(e) =>
                        setCustomWeights((prev) => ({
                          ...prev,
                          [g.name]: Number(e.target.value),
                        }))
                      }
                      className="flex-1 accent-emerald-500 cursor-pointer"
                    />
                    <span className="w-10 text-right font-mono font-bold text-emerald-300 tabular-nums">
                      {g.weightPercent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {isRu ? 'Отмена' : 'Cancel'}
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition-colors shadow-lg shadow-emerald-500/20"
          >
            {isRu ? 'Применить профиль' : 'Apply profile'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
