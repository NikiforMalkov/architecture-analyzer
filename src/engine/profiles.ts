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
    name: 'Node.js (Fastify / raw http)',
    shortName: 'Node.js',
    concurrencyModel: 'Event Loop (1 поток на процесс)',
    rpsPerVcpuHint: '~3 000–6 000 RPS (I/O-bound)',
    typicalIssue: 'Блокировка Event Loop тяжелым CPU или рост памяти при буферизации',
    defaults: {
      cpuCostMs: 0.4,
      ramPerReqMb: 1.0,
      maxConcurrency: 1200,
      baseLatencyMs: 10,
    },
  },
  'nodejs-express': {
    id: 'nodejs-express',
    name: 'Node.js (Express)',
    shortName: 'Express',
    concurrencyModel: 'Event Loop + цепочка middleware',
    rpsPerVcpuHint: '~1 800–3 500 RPS (I/O-bound)',
    typicalIssue: 'Оверхед middleware и блокировка Event Loop синхронным кодом / JSON',
    defaults: {
      cpuCostMs: 0.6,
      ramPerReqMb: 1.4,
      maxConcurrency: 1000,
      baseLatencyMs: 14,
    },
  },
  'nodejs-nestjs': {
    id: 'nodejs-nestjs',
    name: 'Node.js (NestJS)',
    shortName: 'NestJS',
    concurrencyModel: 'Event Loop + DI-контейнер и пайпы',
    rpsPerVcpuHint: '~1 200–2 500 RPS (I/O-bound)',
    typicalIssue: 'Тяжелая валидация (class-validator), DI и сериализация на Event Loop',
    defaults: {
      cpuCostMs: 0.85,
      ramPerReqMb: 1.8,
      maxConcurrency: 900,
      baseLatencyMs: 18,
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
  'python-litestar': {
    id: 'python-litestar',
    name: 'Python (Litestar / Starlette)',
    shortName: 'Litestar',
    concurrencyModel: 'ASGI Event Loop (лёгкий роутер)',
    rpsPerVcpuHint: '~800–2 800 RPS (async I/O)',
    typicalIssue: 'GIL на CPU-bound задачах; меньше оверхеда на валидацию, чем у FastAPI',
    defaults: {
      cpuCostMs: 0.85,
      ramPerReqMb: 1.8,
      maxConcurrency: 650,
      baseLatencyMs: 14,
    },
  },
  'python-sync': {
    id: 'python-sync',
    name: 'Python (Django / Gunicorn)',
    shortName: 'Django',
    concurrencyModel: 'GIL / Синхронные воркеры (Gunicorn)',
    rpsPerVcpuHint: '~100–300 RPS',
    typicalIssue: 'Быстрое исчерпание воркеров на I/O-ожиданиях и большой расход RAM',
    defaults: {
      cpuCostMs: 4.0,
      ramPerReqMb: 48,
      maxConcurrency: 24,
      baseLatencyMs: 38,
    },
  },
  'python-flask': {
    id: 'python-flask',
    name: 'Python (Flask / Gunicorn)',
    shortName: 'Flask',
    concurrencyModel: 'GIL / Синхронные воркеры (WSGI)',
    rpsPerVcpuHint: '~150–450 RPS',
    typicalIssue: 'Блокировка синхронных воркеров на запросах к БД и внешним API',
    defaults: {
      cpuCostMs: 2.8,
      ramPerReqMb: 30,
      maxConcurrency: 32,
      baseLatencyMs: 26,
    },
  },
  'python-celery': {
    id: 'python-celery',
    name: 'Python (Celery worker)',
    shortName: 'Celery',
    concurrencyModel: 'Prefork-воркеры (фоновые задачи)',
    rpsPerVcpuHint: '~50–200 задач/с',
    typicalIssue: 'Высокий расход RAM на prefork-процессы и рост очереди при долгих задачах',
    defaults: {
      cpuCostMs: 6.5,
      ramPerReqMb: 65,
      maxConcurrency: 16,
      baseLatencyMs: 120,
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
    name: 'PHP (Nginx + PHP-FPM)',
    shortName: 'PHP-FPM',
    concurrencyModel: '1 запрос = 1 процесс (max_children)',
    rpsPerVcpuHint: '~250–800 RPS',
    typicalIssue: 'Исчерпание max_children при медленных ответах от БД или внешних API',
    defaults: {
      cpuCostMs: 2.0,
      ramPerReqMb: 32,
      maxConcurrency: 40,
      baseLatencyMs: 25,
    },
  },
  'php-apache': {
    id: 'php-apache',
    name: 'PHP (Apache mod_php)',
    shortName: 'Apache PHP',
    concurrencyModel: '1 запрос = 1 тяжёлый процесс (MaxRequestWorkers)',
    rpsPerVcpuHint: '~120–400 RPS',
    typicalIssue: 'Высокий расход RAM на процесс и быстрое исчерпание MaxRequestWorkers',
    defaults: {
      cpuCostMs: 2.8,
      ramPerReqMb: 55,
      maxConcurrency: 30,
      baseLatencyMs: 32,
    },
  },
  'php-laravel': {
    id: 'php-laravel',
    name: 'PHP (Laravel / FPM)',
    shortName: 'Laravel',
    concurrencyModel: '1 запрос = 1 процесс (boot фреймворка)',
    rpsPerVcpuHint: '~120–350 RPS (без Octane)',
    typicalIssue: 'Долгий bootstrap фреймворка, Eloquent N+1 и лимит max_children',
    defaults: {
      cpuCostMs: 3.8,
      ramPerReqMb: 48,
      maxConcurrency: 35,
      baseLatencyMs: 55,
    },
  },
  'php-symfony': {
    id: 'php-symfony',
    name: 'PHP (Symfony / FPM)',
    shortName: 'Symfony',
    concurrencyModel: '1 запрос = 1 процесс (DI-контейнер)',
    rpsPerVcpuHint: '~150–450 RPS (prod cache)',
    typicalIssue: 'Оверхед Doctrine ORM и DI-контейнера; без OPcache резко падает RPS',
    defaults: {
      cpuCostMs: 3.2,
      ramPerReqMb: 44,
      maxConcurrency: 38,
      baseLatencyMs: 45,
    },
  },
  'php-yii2': {
    id: 'php-yii2',
    name: 'PHP (Yii2 / FPM)',
    shortName: 'Yii2',
    concurrencyModel: '1 запрос = 1 процесс (ActiveRecord)',
    rpsPerVcpuHint: '~200–550 RPS',
    typicalIssue: 'ActiveRecord на больших выборках и исчерпание max_children при I/O-ожиданиях',
    defaults: {
      cpuCostMs: 2.5,
      ramPerReqMb: 38,
      maxConcurrency: 40,
      baseLatencyMs: 35,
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
