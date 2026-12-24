export type Lang = 'en' | 'ru';

export interface Translations {
  appSubtitle: string;
  loadLabel: string;
  payloadLabel: string;
  addNode: string;
  peakAvgTitle: string;
  peakMultTitle: (m: number) => string;
  statusCrit: (n: number) => string;
  statusWarn: (n: number) => string;
  statusOk: string;
  nodeOptions: Record<string, string>;
  clientSubtitle: string;
  clientCardHint: string;
  latencyTooltip: string;
  inspectorNode: (label: string) => string;
  inspectorEdge: string;
  inspectorAnalysis: string;
  recsCount: (n: number) => string;
  deleteNode: string;
  deleteEdge: string;
  fieldName: string;
  fieldRuntime: string;
  fieldDbType: string;
  clientInspectorHint: string;
  fieldReplicas: string;
  fieldVcpu: string;
  fieldRam: string;
  fieldNetwork: string;
  fieldMaxConn: string;
  fieldPool: string;
  fieldBaseLatency: string;
  fieldCpuCost: string;
  fieldCacheHit: string;
  fieldWorkingSet: string;
  fieldIops: string;
  fieldDiskWrite: string;
  fieldBatchSize: string;
  unitGb: string;
  unitMbps: string;
  unitMs: string;
  unitMbS: string;
  unitRows: string;
  unitKb: string;
  calcMetrics: string;
  metricReadWrite: string;
  metricConcurrency: string;
  metricNetwork: string;
  metricLatency: string;
  fieldTrafficPercent: string;
  fieldFanOut: string;
  fieldPayload: string;
  fieldOperation: string;
  opMixed: string;
  opRead: string;
  opWrite: string;
  edgeRpsFlow: string;
  edgeBandwidth: string;
  healthyTitle: string;
  healthyBody: string;
  inspectorFooterHint: string;
  presetMeta: Record<string, { name: string; description: string }>;
  runtimeMeta: Record<string, { concurrencyModel: string; rpsPerVcpuHint: string }>;
  metricLabels: Record<string, string>;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  ru: {
    appSubtitle: 'Симулятор узких мест',
    loadLabel: 'Нагрузка',
    payloadLabel: 'Payload',
    addNode: 'Узел',
    peakAvgTitle: 'Средняя нагрузка',
    peakMultTitle: (m) => `Пиковая нагрузка ×${m}`,
    statusCrit: (n) => `${n} крит.`,
    statusWarn: (n) => `${n} предупр.`,
    statusOk: 'OK',
    nodeOptions: {
      service: 'API Service',
      database: 'База данных',
      cache: 'Кэш (Redis)',
      queue: 'Очередь (Kafka)',
      loadBalancer: 'Load Balancer',
      externalApi: 'External API',
    },
    clientSubtitle: 'Источник трафика',
    clientCardHint: 'Входящая нагрузка на систему',
    latencyTooltip: 'Оценочная задержка W = W0 / (1 - ρ)',
    inspectorNode: (label) => `Узел: ${label}`,
    inspectorEdge: 'Связь (ребро)',
    inspectorAnalysis: 'Анализ узких мест',
    recsCount: (n) => `${n} реком.`,
    deleteNode: 'Удалить узел',
    deleteEdge: 'Удалить связь',
    fieldName: 'Название',
    fieldRuntime: 'Стек / Рантайм',
    fieldDbType: 'Тип БД',
    clientInspectorHint:
      'Трафик задаётся глобальным ползунком RPS в верхней панели. Вы можете изменить процент, fan-out и payload на исходящих рёбрах.',
    fieldReplicas: 'Реплики',
    fieldVcpu: 'vCPU / инст.',
    fieldRam: 'RAM / инст.',
    fieldNetwork: 'Сеть / инст.',
    fieldMaxConn: 'max_connections',
    fieldPool: 'Пул / воркеры',
    fieldBaseLatency: 'База latency W₀',
    fieldCpuCost: 'CPU на запрос',
    fieldCacheHit: 'Cache Hit Ratio',
    fieldWorkingSet: 'Working Set',
    fieldIops: 'Лимит IOPS',
    fieldDiskWrite: 'Запись на диск',
    fieldBatchSize: 'Размер батча',
    unitGb: 'ГБ',
    unitMbps: 'Мбит/с',
    unitMs: 'мс',
    unitMbS: 'МБ/с',
    unitRows: 'строк',
    unitKb: 'КБ',
    calcMetrics: 'Расчётные метрики',
    metricReadWrite: 'Read / Write',
    metricConcurrency: 'Конкурентность L',
    metricNetwork: 'Сеть',
    metricLatency: 'Latency W',
    fieldTrafficPercent: 'Трафик (%)',
    fieldFanOut: 'Fan-out',
    fieldPayload: 'Payload',
    fieldOperation: 'Операция',
    opMixed: 'Read / Write (80/20)',
    opRead: 'Только Read',
    opWrite: 'Только Write',
    edgeRpsFlow: 'Поток RPS',
    edgeBandwidth: 'Полоса пропускания',
    healthyTitle: 'Архитектура держит нагрузку',
    healthyBody:
      'Все узлы работают ниже порога 70%. Покрутите ползунок RPS или включите пиковый множитель ×3 / ×5, чтобы найти первое узкое место.',
    inspectorFooterHint:
      'Кликните на любой узел или связь на графе, чтобы настроить параметры (стек, реплики, пул соединений, payload, fan-out).',
    presetMeta: {
      'simple-crud': {
        name: 'CRUD: Node.js + Postgres',
        description: 'Классический веб-сервис: на росте RPS первым краснеет пул соединений и диск БД',
      },
      'go-redis-pg': {
        name: 'Go + Redis + Postgres',
        description: 'Высокопроизводительный API с кэшем Redis (cache-aside) и разделением чтения/записи',
      },
      'kafka-clickhouse': {
        name: 'Kafka + ClickHouse',
        description: 'Высоконагруженный пайплайн аналитики и логов с батч-записью',
      },
      'php-external': {
        name: 'PHP-FPM + External API',
        description: 'Монолит на PHP/Laravel, где медленный внешний API быстро съедает max_children',
      },
      'python-fastapi-celery': {
        name: 'FastAPI + Celery + Postgres',
        description: 'Python API с выносом тяжёлых задач в Celery-воркеры (высокий расход RAM на prefork)',
      },
    },
    runtimeMeta: {
      nodejs: {
        concurrencyModel: 'Event Loop (1 поток на процесс)',
        rpsPerVcpuHint: '~3 000–6 000 RPS (I/O-bound)',
      },
      'nodejs-express': {
        concurrencyModel: 'Event Loop + цепочка middleware',
        rpsPerVcpuHint: '~1 800–3 500 RPS (I/O-bound)',
      },
      'nodejs-nestjs': {
        concurrencyModel: 'Event Loop + DI-контейнер и пайпы',
        rpsPerVcpuHint: '~1 200–2 500 RPS (I/O-bound)',
      },
      'python-async': {
        concurrencyModel: 'Event Loop + GIL (Uvicorn workers)',
        rpsPerVcpuHint: '~500–2 000 RPS (async I/O)',
      },
      'python-litestar': {
        concurrencyModel: 'ASGI Event Loop (лёгкий роутер)',
        rpsPerVcpuHint: '~800–2 800 RPS (async I/O)',
      },
      'python-sync': {
        concurrencyModel: 'GIL / Синхронные воркеры (Gunicorn)',
        rpsPerVcpuHint: '~100–300 RPS',
      },
      'python-flask': {
        concurrencyModel: 'GIL / Синхронные воркеры (WSGI)',
        rpsPerVcpuHint: '~150–450 RPS',
      },
      'python-celery': {
        concurrencyModel: 'Prefork-воркеры (фоновые задачи)',
        rpsPerVcpuHint: '~50–200 задач/с',
      },
      go: {
        concurrencyModel: 'Goroutines (M:N планировщик)',
        rpsPerVcpuHint: '~10 000–30 000+ RPS',
      },
      'php-fpm': {
        concurrencyModel: '1 запрос = 1 процесс (max_children)',
        rpsPerVcpuHint: '~250–800 RPS',
      },
      'php-apache': {
        concurrencyModel: '1 запрос = 1 процесс (MaxRequestWorkers)',
        rpsPerVcpuHint: '~120–400 RPS',
      },
      'php-laravel': {
        concurrencyModel: '1 запрос = 1 процесс (boot фреймворка)',
        rpsPerVcpuHint: '~120–350 RPS (без Octane)',
      },
      'php-symfony': {
        concurrencyModel: '1 запрос = 1 процесс (DI-контейнер)',
        rpsPerVcpuHint: '~150–450 RPS (prod cache)',
      },
      'php-yii2': {
        concurrencyModel: '1 запрос = 1 процесс (ActiveRecord)',
        rpsPerVcpuHint: '~200–550 RPS',
      },
    },
    metricLabels: {
      cpu: 'CPU',
      network: 'Сеть',
      ram: 'RAM',
      iops: 'IOPS',
      disk: 'Запись',
      pool: 'Пул',
      dbPool: 'Пул БД',
    },
  },
  en: {
    appSubtitle: 'Bottleneck Simulator',
    loadLabel: 'Traffic',
    payloadLabel: 'Payload',
    addNode: 'Node',
    peakAvgTitle: 'Average traffic',
    peakMultTitle: (m) => `Peak multiplier ×${m}`,
    statusCrit: (n) => `${n} crit.`,
    statusWarn: (n) => `${n} warn.`,
    statusOk: 'OK',
    nodeOptions: {
      service: 'API Service',
      database: 'Database',
      cache: 'Cache (Redis)',
      queue: 'Queue (Kafka)',
      loadBalancer: 'Load Balancer',
      externalApi: 'External API',
    },
    clientSubtitle: 'Traffic Source',
    clientCardHint: 'Incoming system load',
    latencyTooltip: 'Estimated latency W = W0 / (1 - ρ)',
    inspectorNode: (label) => `Node: ${label}`,
    inspectorEdge: 'Edge (Connection)',
    inspectorAnalysis: 'Bottleneck Analysis',
    recsCount: (n) => `${n} tips`,
    deleteNode: 'Delete node',
    deleteEdge: 'Delete edge',
    fieldName: 'Name',
    fieldRuntime: 'Runtime / Stack',
    fieldDbType: 'Database Type',
    clientInspectorHint:
      'Traffic is controlled by the global RPS slider in the top bar. You can adjust percentage, fan-out, and payload on outgoing edges.',
    fieldReplicas: 'Replicas',
    fieldVcpu: 'vCPU / inst.',
    fieldRam: 'RAM / inst.',
    fieldNetwork: 'Network / inst.',
    fieldMaxConn: 'max_connections',
    fieldPool: 'Pool / Workers',
    fieldBaseLatency: 'Base latency W₀',
    fieldCpuCost: 'CPU per req',
    fieldCacheHit: 'Cache Hit Ratio',
    fieldWorkingSet: 'Working Set',
    fieldIops: 'IOPS Limit',
    fieldDiskWrite: 'Disk Write',
    fieldBatchSize: 'Batch Size',
    unitGb: 'GB',
    unitMbps: 'Mbps',
    unitMs: 'ms',
    unitMbS: 'MB/s',
    unitRows: 'rows',
    unitKb: 'KB',
    calcMetrics: 'Calculated Metrics',
    metricReadWrite: 'Read / Write',
    metricConcurrency: 'Concurrency L',
    metricNetwork: 'Network',
    metricLatency: 'Latency W',
    fieldTrafficPercent: 'Traffic (%)',
    fieldFanOut: 'Fan-out',
    fieldPayload: 'Payload',
    fieldOperation: 'Operation',
    opMixed: 'Read / Write (80/20)',
    opRead: 'Read only',
    opWrite: 'Write only',
    edgeRpsFlow: 'RPS Flow',
    edgeBandwidth: 'Bandwidth',
    healthyTitle: 'Architecture is healthy',
    healthyBody:
      'All nodes are operating below 70% utilization. Increase the RPS slider or toggle ×3 / ×5 peak load to spot the first bottleneck.',
    inspectorFooterHint:
      'Click any node or edge on the graph to edit parameters (runtime, replicas, connection pool, payload, fan-out).',
    presetMeta: {
      'simple-crud': {
        name: 'CRUD: Node.js + Postgres',
        description: 'Classic web service: as RPS grows, the DB connection pool and disk saturate first',
      },
      'go-redis-pg': {
        name: 'Go + Redis + Postgres',
        description: 'High-throughput API with Redis cache-aside and read/write separation',
      },
      'kafka-clickhouse': {
        name: 'Kafka + ClickHouse',
        description: 'High-volume analytics and logs pipeline with batched writes',
      },
      'php-external': {
        name: 'PHP-FPM + External API',
        description: 'PHP/Laravel monolith where a slow external API quickly exhausts max_children',
      },
      'python-fastapi-celery': {
        name: 'FastAPI + Celery + Postgres',
        description: 'Python API offloading heavy tasks to Celery workers (high prefork RAM usage)',
      },
    },
    runtimeMeta: {
      nodejs: {
        concurrencyModel: 'Event Loop (1 thread per process)',
        rpsPerVcpuHint: '~3,000–6,000 RPS (I/O-bound)',
      },
      'nodejs-express': {
        concurrencyModel: 'Event Loop + middleware chain',
        rpsPerVcpuHint: '~1,800–3,500 RPS (I/O-bound)',
      },
      'nodejs-nestjs': {
        concurrencyModel: 'Event Loop + DI container & pipes',
        rpsPerVcpuHint: '~1,200–2,500 RPS (I/O-bound)',
      },
      'python-async': {
        concurrencyModel: 'Event Loop + GIL (Uvicorn workers)',
        rpsPerVcpuHint: '~500–2,000 RPS (async I/O)',
      },
      'python-litestar': {
        concurrencyModel: 'ASGI Event Loop (lightweight router)',
        rpsPerVcpuHint: '~800–2,800 RPS (async I/O)',
      },
      'python-sync': {
        concurrencyModel: 'GIL / Sync workers (Gunicorn)',
        rpsPerVcpuHint: '~100–300 RPS',
      },
      'python-flask': {
        concurrencyModel: 'GIL / Sync workers (WSGI)',
        rpsPerVcpuHint: '~150–450 RPS',
      },
      'python-celery': {
        concurrencyModel: 'Prefork workers (background tasks)',
        rpsPerVcpuHint: '~50–200 tasks/s',
      },
      go: {
        concurrencyModel: 'Goroutines (M:N scheduler)',
        rpsPerVcpuHint: '~10,000–30,000+ RPS',
      },
      'php-fpm': {
        concurrencyModel: '1 request = 1 process (max_children)',
        rpsPerVcpuHint: '~250–800 RPS',
      },
      'php-apache': {
        concurrencyModel: '1 request = 1 process (MaxRequestWorkers)',
        rpsPerVcpuHint: '~120–400 RPS',
      },
      'php-laravel': {
        concurrencyModel: '1 request = 1 process (framework boot)',
        rpsPerVcpuHint: '~120–350 RPS (without Octane)',
      },
      'php-symfony': {
        concurrencyModel: '1 request = 1 process (DI container)',
        rpsPerVcpuHint: '~150–450 RPS (prod cache)',
      },
      'php-yii2': {
        concurrencyModel: '1 request = 1 process (ActiveRecord)',
        rpsPerVcpuHint: '~200–550 RPS',
      },
    },
    metricLabels: {
      cpu: 'CPU',
      network: 'Network',
      ram: 'RAM',
      iops: 'IOPS',
      disk: 'Disk Write',
      pool: 'Pool',
      dbPool: 'DB Pool',
    },
  },
};
