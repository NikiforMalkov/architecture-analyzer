import type { DbProfileId, RuntimeProfileId } from './types';

export interface RuntimeProfile {
  id: RuntimeProfileId;
  name: string;
  shortName: string;
  concurrencyModel: string;
  rpsPerVcpuHint: string;
  typicalIssue: string;
  defaults: {
    cpuCostMs: number;
    ramPerReqMb: number;
    maxConcurrency: number;
    baseLatencyMs: number;
  };
}

export interface DbProfile {
  id: DbProfileId;
  name: string;
  shortName: string;
  readIssue: string;
  writeIssue: string;
  defaults: {
    maxConcurrency: number;
    maxIops: number;
    diskWriteMbS: number;
    baseLatencyMs: number;
    cpuCostMs: number;
    workingSetGb: number;
    avgRowKb: number;
    ramGb: number;
    networkMbps: number;
    batchSize: number;
  };
}

export const RUNTIME_PROFILES: Record<RuntimeProfileId, RuntimeProfile> = {
  nodejs: {
    id: 'nodejs',
    name: 'Node.js (TS/JS)',
    shortName: 'Node.js',
    concurrencyModel: 'Event Loop (1 поток на процесс)',
    rpsPerVcpuHint: '~2 000–5 000 RPS (I/O-bound)',
    typicalIssue: 'Блокировка Event Loop тяжелым CPU или рост памяти при буферизации',
    defaults: {
      cpuCostMs: 0.45,
      ramPerReqMb: 1.2,
      maxConcurrency: 1000,
      baseLatencyMs: 12,
    },
  },
  'python-async': {
    id: 'python-async',
    name: 'Python (FastAPI async)',
    shortName: 'FastAPI',
    concurrencyModel: 'Event Loop + GIL (Uvicorn workers)',
    rpsPerVcpuHint: '~500–2 000 RPS (async I/O)',
    typicalIssue: 'Высокий расход RAM на воркер и медленный CPU-bound код',
    defaults: {
      cpuCostMs: 1.1,
      ramPerReqMb: 2.5,
      maxConcurrency: 500,
      baseLatencyMs: 18,
    },
  },
  'python-sync': {
    id: 'python-sync',
    name: 'Python (Django/Flask sync)',
    shortName: 'Django',
    concurrencyModel: 'GIL / Синхронные воркеры (Gunicorn)',
    rpsPerVcpuHint: '~100–300 RPS',
    typicalIssue: 'Быстрое исчерпание воркеров на I/O-ожиданиях и большой расход RAM',
    defaults: {
      cpuCostMs: 4.0,
      ramPerReqMb: 45,
      maxConcurrency: 24,
      baseLatencyMs: 35,
    },
  },
  go: {
    id: 'go',
    name: 'Go (net/http, Gin, Fiber)',
    shortName: 'Go',
    concurrencyModel: 'Goroutines (M:N планировщик)',
    rpsPerVcpuHint: '~10 000–30 000+ RPS',
    typicalIssue: 'Минимальный оверхед; чаще упирается в пул БД или сеть',
    defaults: {
      cpuCostMs: 0.09,
      ramPerReqMb: 0.15,
      maxConcurrency: 5000,
      baseLatencyMs: 5,
    },
  },
  'php-fpm': {
    id: 'php-fpm',
    name: 'PHP (FPM / Laravel)',
    shortName: 'PHP-FPM',
    concurrencyModel: '1 запрос = 1 процесс (max_children)',
    rpsPerVcpuHint: '~200–800 RPS',
    typicalIssue: 'Исчерпание max_children при медленных ответах от БД или внешних API',
    defaults: {
      cpuCostMs: 2.2,
      ramPerReqMb: 35,
      maxConcurrency: 40,
      baseLatencyMs: 28,
    },
  },
};

export const DB_PROFILES: Record<DbProfileId, DbProfile> = {
  postgres: {
    id: 'postgres',
    name: 'PostgreSQL',
    shortName: 'Postgres',
    readIssue: 'Нехватка RAM (Buffer Pool) → уход на диск; тяжелые JOIN без индексов',
    writeIssue: 'Лимит fsync/IOPS, раздувание индексов, блокировки, max_connections',
    defaults: {
      maxConcurrency: 100,
      maxIops: 3000,
      diskWriteMbS: 150,
      baseLatencyMs: 8,
      cpuCostMs: 0.8,
      workingSetGb: 18,
      avgRowKb: 4,
      ramGb: 16,
      networkMbps: 1000,
      batchSize: 1,
    },
  },
  clickhouse: {
    id: 'clickhouse',
    name: 'ClickHouse',
    shortName: 'ClickHouse',
    readIssue: 'Точечные запросы (SELECT WHERE id = x) работают плохо',
    writeIssue: 'Частые мелкие INSERT вызывают ошибку "Too many parts"',
    defaults: {
      maxConcurrency: 200,
      maxIops: 12000,
      diskWriteMbS: 500,
      baseLatencyMs: 25,
      cpuCostMs: 1.5,
      workingSetGb: 20,
      avgRowKb: 2,
      ramGb: 32,
      networkMbps: 10000,
      batchSize: 500,
    },
  },
  redis: {
    id: 'redis',
    name: 'Redis',
    shortName: 'Redis',
    readIssue: 'Однопоточный; тяжелые команды (KEYS *, HGETALL) блокируют всё',
    writeIssue: 'Ограничен объемом RAM и пропускной способностью сети',
    defaults: {
      maxConcurrency: 10000,
      maxIops: 80000,
      diskWriteMbS: 300,
      baseLatencyMs: 1.2,
      cpuCostMs: 0.015,
      workingSetGb: 4,
      avgRowKb: 1,
      ramGb: 8,
      networkMbps: 1000,
      batchSize: 1,
    },
  },
  mongodb: {
    id: 'mongodb',
    name: 'MongoDB',
    shortName: 'MongoDB',
    readIssue: 'Запросы без индексов (collection scan), working set > RAM',
    writeIssue: 'Конкуренция на уровне документов/коллекций, рост индексов в RAM',
    defaults: {
      maxConcurrency: 200,
      maxIops: 5000,
      diskWriteMbS: 200,
      baseLatencyMs: 10,
      cpuCostMs: 0.65,
      workingSetGb: 22,
      avgRowKb: 6,
      ramGb: 16,
      networkMbps: 1000,
      batchSize: 1,
    },
  },
};
