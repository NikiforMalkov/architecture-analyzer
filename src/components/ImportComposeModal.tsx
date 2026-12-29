import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FileCode2, Upload, X, AlertCircle, CheckCircle2, Sparkles, Link2, Loader2 } from 'lucide-react';
import { parseDockerCompose } from '../engine/composeParser';
import { useArchStore } from '../store/useArchStore';

const SAMPLE_COMPOSE = `services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
    depends_on:
      - api

  api:
    build: ./api
    environment:
      - DATABASE_URL=postgres://app:secret@postgres:5432/app
      - REDIS_URL=redis://redis:6379
      - KAFKA_BROKERS=kafka:9092
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_started
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: "2"
          memory: 4G

  redis:
    image: redis:7-alpine
    deploy:
      resources:
        limits:
          memory: 2G

  kafka:
    image: confluentinc/cp-kafka:7.6.0
    deploy:
      resources:
        limits:
          cpus: "2"
          memory: 4G

  postgres:
    image: postgres:16-alpine
    deploy:
      resources:
        limits:
          cpus: "4"
          memory: 16G
`;

interface ImportComposeModalProps {
  open: boolean;
  onClose: () => void;
}

export function ImportComposeModal({ open, onClose }: ImportComposeModalProps) {
  const { lang, importGraph } = useArchStore();
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const isRu = lang === 'ru';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setText(content);
      setError(null);
      setWarnings([]);
    };
    reader.readAsText(file);
  };

  const handleFetchUrl = async () => {
    const target = url.trim();
    if (!target) return;
    setLoadingUrl(true);
    setError(null);
    setWarnings([]);
    try {
      const res = await fetch(target);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const content = await res.text();
      setText(content);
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

  const handleImport = () => {
    if (!text.trim()) {
      setError(
        isRu
          ? 'Вставьте содержимое docker-compose.yml или загрузите файл.'
          : 'Paste your docker-compose.yml content or upload a file.'
      );
      return;
    }
    try {
      const result = parseDockerCompose(text, lang);
      importGraph(result.nodes, result.edges);
      setWarnings(result.summary.warnings);
      setError(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  let previewStats: { services: number; edges: number; warnings: string[] } | null = null;
  if (text.trim()) {
    try {
      const parsed = parseDockerCompose(text, lang);
      previewStats = {
        services: parsed.summary.servicesCount,
        edges: parsed.summary.edgesCount,
        warnings: parsed.summary.warnings,
      };
    } catch {
      previewStats = null;
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <FileCode2 className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                {isRu ? 'Импорт docker-compose.yml' : 'Import docker-compose.yml'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isRu
                  ? 'Автоматически соберёт граф сервисов, связи (depends_on / env) и лимиты CPU/RAM'
                  : 'Automatically builds nodes, edges (depends_on / env), and CPU/RAM limits'}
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
        <div className="p-5 flex-1 overflow-y-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".yml,.yaml,text/yaml"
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
                  setText(SAMPLE_COMPOSE);
                  setError(null);
                  setWarnings([]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-xs font-medium text-sky-300 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isRu ? 'Пример' : 'Load sample'}
              </button>
            </div>

            {previewStats && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {isRu
                    ? `${previewStats.services} серв. · ${previewStats.edges} связ.`
                    : `${previewStats.services} svc · ${previewStats.edges} edges`}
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
                placeholder="https://raw.githubusercontent.com/.../docker-compose.yml"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-sky-500/60 focus:outline-none text-xs text-slate-200 placeholder:text-slate-600"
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
              setError(null);
            }}
            spellCheck={false}
            placeholder={
              isRu
                ? 'Вставьте содержимое docker-compose.yml сюда...'
                : 'Paste your docker-compose.yml content here...'
            }
            className="w-full h-72 rounded-xl bg-slate-950 border border-slate-800 focus:border-sky-500/60 focus:outline-none p-3.5 font-mono text-xs text-slate-200 placeholder:text-slate-600 resize-none"
          />

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {(warnings.length > 0 || (previewStats && previewStats.warnings.length > 0)) && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div className="space-y-1">
                {(warnings.length > 0 ? warnings : previewStats?.warnings ?? []).map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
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
            onClick={handleImport}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 transition-colors shadow-lg shadow-sky-500/20"
          >
            {isRu ? 'Собрать граф' : 'Build graph'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
