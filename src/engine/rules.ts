import type { ArchNodeData, NodeEvalResult, ResourceMetric, RuleWarning } from './types';
import type { Lang } from '../i18n';

function makeId(nodeId: string, category: string, suffix: string) {
  return `${nodeId}-${category}-${suffix}`;
}

export function evaluateRulesForNode(
  nodeId: string,
  data: ArchNodeData,
  metrics: ResourceMetric[],
  evalSummary: Pick<
    NodeEvalResult,
    'inRps' | 'readRps' | 'writeRps' | 'bandwidthMbps' | 'concurrencyL' | 'effectiveLatencyMs' | 'baseLatencyMs'
  >,
  lang: Lang = 'en'
): RuleWarning[] {
  const warnings: RuleWarning[] = [];
  const label = data.label;
  const ru = lang === 'ru';

  const getMetric = (key: ResourceMetric['key']) => metrics.find((m) => m.key === key);

  // 1. Network rule
  const net = getMetric('network');
  if (net && net.utilization >= 0.7) {
    const isCrit = net.utilization >= 0.95;
    warnings.push({
      id: makeId(nodeId, 'network', 'bw'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'network',
      title: ru
        ? isCrit
          ? 'Потолок пропускной способности сети'
          : 'Высокая загрузка сети'
        : isCrit
          ? 'Network bandwidth saturated'
          : 'High network utilization',
      metric: `${Math.round(net.utilization * 100)}% (${net.usedText} / ${net.limitText})`,
      description: ru
        ? 'Сеть узла близка к насыщению. При росте payload или RPS пакеты начнут ставиться в очередь и появятся таймауты.'
        : 'The node network interface is nearing saturation. Further payload or RPS growth will cause queuing and timeouts.',
      solutions: ru
        ? [
            'Включить сжатие gzip / Brotli для ответов',
            'Перейти с JSON на бинарный протокол (gRPC / Protobuf)',
            'Добавить CDN для статики и кэшируемых ответов',
            'Уменьшить размер payload (пагинация, проекция полей)',
          ]
        : [
            'Enable gzip / Brotli response compression',
            'Switch from JSON to a binary protocol (gRPC / Protobuf)',
            'Add a CDN for static and cacheable responses',
            'Reduce payload size (pagination, field projection)',
          ],
    });
  }

  // 2. CPU rule
  const cpu = getMetric('cpu');
  if (cpu && cpu.utilization >= 0.7) {
    const isCrit = cpu.utilization >= 0.95;
    const isNode =
      data.runtime === 'nodejs' ||
      data.runtime === 'nodejs-express' ||
      data.runtime === 'nodejs-nestjs';
    const isPython =
      data.runtime === 'python-sync' ||
      data.runtime === 'python-async' ||
      data.runtime === 'python-litestar' ||
      data.runtime === 'python-flask' ||
      data.runtime === 'python-celery';
    const runtimeHint = ru
      ? isNode
        ? 'Для Node.js тяжелый CPU блокирует Event Loop — вынесите задачи в worker_threads или отдельный сервис.'
        : isPython
          ? 'Для Python рассмотрите увеличение числа воркеров или вынос горячих участков на Go/Rust.'
          : data.dbType === 'redis'
            ? 'Redis однопоточный: проверьте отсутствие тяжелых команд (KEYS *, большие HGETALL).'
            : 'CPU утилизация вызывает нелинейный рост задержек по закону очередей M/M/1.'
      : isNode
        ? 'Heavy CPU work blocks the Node.js Event Loop — offload it to worker_threads or a separate service.'
        : isPython
          ? 'For Python, consider adding workers or moving hot paths to Go/Rust.'
          : data.dbType === 'redis'
            ? 'Redis is single-threaded: avoid expensive commands (KEYS *, large HGETALL).'
            : 'High CPU utilization causes non-linear latency spikes under M/M/1 queuing.';

    warnings.push({
      id: makeId(nodeId, 'cpu', 'util'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'cpu',
      title: ru
        ? isCrit
          ? 'Перегрузка CPU'
          : 'Высокая нагрузка на CPU'
        : isCrit
          ? 'CPU overloaded'
          : 'High CPU utilization',
      metric: `${Math.round(cpu.utilization * 100)}% (${cpu.usedText} / ${cpu.limitText})`,
      description: runtimeHint,
      solutions: ru
        ? [
            'Увеличить число реплик (горизонтальное масштабирование) или vCPU',
            'Оптимизировать сериализацию, криптографию и парсинг на горячем пути',
            data.kind === 'database'
              ? 'Добавить недостающие индексы и убрать тяжелые JOIN'
              : 'Включить кэширование (Redis) перед сервисом',
          ]
        : [
            'Scale out replicas horizontally or increase vCPU',
            'Optimize serialization, crypto, and parsing on the hot path',
            data.kind === 'database'
              ? 'Add missing indexes and eliminate expensive JOINs'
              : 'Add caching (Redis) in front of the service',
          ],
    });
  }

  // 3. Concurrency / Connection Pool rule (Little's Law)
  const conc = getMetric('concurrency');
  if (conc && conc.utilization >= 0.7) {
    const isCrit = conc.utilization >= 0.95;
    const solutions = ru
      ? data.dbType === 'postgres'
        ? [
            'Поставить PgBouncer (transaction pooling) перед PostgreSQL',
            'Уменьшить время удержания транзакций в приложении',
            'Добавить Read-реплику для разгрузки чтения',
          ]
        : data.dbType === 'mysql' || data.dbType === 'mariadb'
          ? [
              'Поставить ProxySQL для пулинга соединений и read/write split',
              'Уменьшить время удержания транзакций и проверить индексы',
              'Добавить Read-реплику для разгрузки чтения',
            ]
          : data.dbType === 'sqlite'
            ? [
                'Включить WAL-режим и увеличить busy_timeout',
                'Вынести запись в очередь (один writer) или мигрировать на PostgreSQL/MySQL',
              ]
        : data.runtime === 'php-apache'
          ? [
              'Перейти с Apache mod_php на Nginx + PHP-FPM для снижения расхода RAM',
              'Увеличить MaxRequestWorkers (проверив лимит RAM)',
              'Сократить время ответов от БД и внешних API (асинхронные очереди)',
            ]
          : data.runtime === 'php-fpm' ||
              data.runtime === 'php-laravel' ||
              data.runtime === 'php-symfony' ||
              data.runtime === 'php-yii2'
            ? [
                'Увеличить pm.max_children (проверив лимит RAM)',
                'Сократить время ответов от БД и внешних API (асинхронные очереди)',
                'Включить OPcache / кэш конфигов и рассмотреть Octane/RoadRunner',
              ]
            : [
                'Увеличить размер пула соединений / число воркеров',
                'Снизить latency W (оптимизация запросов, кэш)',
                'Ввести backpressure / rate limiting и таймауты',
              ]
      : data.dbType === 'postgres'
        ? [
            'Put PgBouncer (transaction pooling) in front of PostgreSQL',
            'Shorten transaction duration in the application',
            'Add a Read Replica to offload read queries',
          ]
        : data.dbType === 'mysql' || data.dbType === 'mariadb'
          ? [
              'Put ProxySQL in front for connection pooling and read/write splitting',
              'Shorten transaction duration and check indexes',
              'Add a Read Replica to offload read queries',
            ]
          : data.dbType === 'sqlite'
            ? [
                'Enable WAL mode and increase busy_timeout',
                'Serialize writes via a queue (single writer) or migrate to PostgreSQL/MySQL',
              ]
        : data.runtime === 'php-apache'
          ? [
              'Migrate from Apache mod_php to Nginx + PHP-FPM to reduce RAM overhead',
              'Increase MaxRequestWorkers (while checking RAM limits)',
              'Reduce DB/external API response time (use async queues)',
            ]
          : data.runtime === 'php-fpm' ||
              data.runtime === 'php-laravel' ||
              data.runtime === 'php-symfony' ||
              data.runtime === 'php-yii2'
            ? [
                'Increase pm.max_children (while checking RAM limits)',
                'Reduce DB/external API response time (use async queues)',
                'Enable OPcache / config caching and consider Octane or RoadRunner',
              ]
            : [
                'Increase connection pool size / worker count',
                'Lower latency W (query optimization, caching)',
                'Add backpressure, rate limiting, and timeouts',
              ];

    warnings.push({
      id: makeId(nodeId, 'concurrency', 'pool'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'concurrency',
      title: ru
        ? data.kind === 'database'
          ? isCrit
            ? 'Исчерпание пула соединений БД'
            : 'Пул соединений БД близок к лимиту'
          : isCrit
            ? 'Исчерпание воркеров / конкурентности'
            : 'Высокая конкурентность (закон Литтла)'
        : data.kind === 'database'
          ? isCrit
            ? 'DB connection pool exhausted'
            : 'DB connection pool nearing limit'
          : isCrit
            ? 'Worker / concurrency limit exhausted'
            : "High concurrency (Little's Law)",
      metric: `${Math.round(conc.utilization * 100)}% (L = ${Math.round(evalSummary.concurrencyL)} / ${conc.limitText})`,
      description: ru
        ? `По закону Литтла L = λ × W сейчас открыто ~${Math.round(evalSummary.concurrencyL)} одновременных контекстов. При переполнении пула новые запросы встанут в очередь.`
        : `By Little's Law (L = λ × W), ~${Math.round(evalSummary.concurrencyL)} concurrent contexts are active. Once the pool is full, new requests queue up.`,
      solutions,
    });
  }

  // 4. RAM / Working set rule
  const ram = getMetric('ram');
  if (ram && ram.utilization >= 0.7) {
    const isCrit = ram.utilization >= 0.95;
    warnings.push({
      id: makeId(nodeId, 'ram', 'mem'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'ram',
      title: ru
        ? data.kind === 'database' || data.kind === 'cache'
          ? 'Working Set не помещается в RAM'
          : 'Высокое потребление памяти'
        : data.kind === 'database' || data.kind === 'cache'
          ? 'Working set exceeds RAM'
          : 'High memory utilization',
      metric: `${Math.round(ram.utilization * 100)}% (${ram.usedText} / ${ram.limitText})`,
      description: ru
        ? data.kind === 'database'
          ? 'Горячие данные и индексы вытесняются на диск — чтение резко деградирует по IOPS и задержке.'
          : data.kind === 'cache'
            ? 'Кэш скоро начнёт вытеснять ключи (eviction), из-за чего вырастет нагрузка на основную БД.'
            : 'Риск OOM Killer при пиковом RPS или буферизации больших ответов.'
        : data.kind === 'database'
          ? 'Hot data and indexes are spilling to disk, sharply increasing IOPS and read latency.'
          : data.kind === 'cache'
            ? 'The cache will soon evict keys, pushing extra load onto the primary database.'
            : 'Risk of OOM kills during peak RPS or large response buffering.',
      solutions: ru
        ? data.kind === 'database'
          ? [
              'Добавить Redis (cache-aside) для горячих запросов',
              'Увеличить RAM инстанса (shared_buffers / WiredTiger)',
              'Пересмотреть и удалить неиспользуемые индексы',
            ]
          : [
              'Увеличить объем RAM или число реплик',
              'Ограничить размер буферов / включить стриминг',
            ]
        : data.kind === 'database'
          ? [
              'Add Redis (cache-aside) for hot queries',
              'Increase instance RAM (shared_buffers / WiredTiger)',
              'Review and drop unused indexes',
            ]
          : [
              'Increase RAM or scale out replicas',
              'Bound buffer sizes and enable streaming',
            ],
    });
  }

  // 5. Disk IOPS & Write throughput
  const iops = getMetric('iops');
  if (iops && iops.utilization >= 0.7) {
    const isCrit = iops.utilization >= 0.95;
    warnings.push({
      id: makeId(nodeId, 'disk', 'iops'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'disk',
      title: ru
        ? isCrit
          ? 'Узкое место по Disk IOPS / WAL'
          : 'Высокая нагрузка на диск (IOPS)'
        : isCrit
          ? 'Disk IOPS / WAL bottleneck'
          : 'High disk IOPS load',
      metric: `${Math.round(iops.utilization * 100)}% (${iops.usedText} / ${iops.limitText})`,
      description: ru
        ? data.dbType === 'postgres'
          ? 'Интенсивная запись и промахи кэша упираются в fsync и лимиты дисковой подсистемы.'
          : 'Высокий поток операций ввода-вывода замедляет чтение и запись.'
        : data.dbType === 'postgres'
          ? 'Heavy writes and cache misses are hitting fsync and disk subsystem limits.'
          : 'High I/O throughput is slowing down reads and writes.',
      solutions: ru
        ? [
            'Вынести запись в очередь (Kafka / RabbitMQ) и писать батчами',
            'Увеличить IOPS диска (NVMe / provisioned IOPS)',
            'Проверить лишние индексы, замедляющие UPDATE/INSERT',
            'Рассмотреть шардирование или партиционирование',
          ]
        : [
            'Buffer writes through a queue (Kafka / RabbitMQ) and write in batches',
            'Upgrade disk IOPS (NVMe / provisioned IOPS)',
            'Audit redundant indexes slowing down UPDATE/INSERT',
            'Consider sharding or partitioning',
          ],
    });
  }

  const disk = getMetric('disk');
  if (disk && disk.utilization >= 0.7) {
    const isCrit = disk.utilization >= 0.95;
    warnings.push({
      id: makeId(nodeId, 'disk', 'bw'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'disk',
      title: ru
        ? 'Лимит пропускной способности записи на диск'
        : 'Disk write throughput limit',
      metric: `${Math.round(disk.utilization * 100)}% (${disk.usedText} / ${disk.limitText})`,
      description: ru
        ? 'Поток записываемых данных превышает комфортный лимит диска.'
        : 'Incoming write volume exceeds comfortable disk throughput.',
      solutions: ru
        ? [
            'Включить батчинг и сжатие перед записью',
            'Вынести исторические данные в холодное хранилище (S3 / ClickHouse)',
            'Увеличить пропускную способность диска',
          ]
        : [
            'Enable batching and compression before writing',
            'Offload historical data to cold storage (S3 / ClickHouse)',
            'Upgrade disk throughput',
          ],
    });
  }

  // 6. ClickHouse small-batch INSERT rule
  if (data.dbType === 'clickhouse' && evalSummary.writeRps > 0) {
    const batchSize = Math.max(1, data.batchSize ?? 1);
    const insertsPerSec = evalSummary.writeRps / batchSize;
    if (insertsPerSec > 50) {
      warnings.push({
        id: makeId(nodeId, 'database', 'ch-parts'),
        nodeId,
        nodeLabel: label,
        severity: insertsPerSec > 150 ? 'critical' : 'warning',
        category: 'database',
        title: ru
          ? 'Риск "Too many parts" в ClickHouse'
          : 'ClickHouse "Too many parts" risk',
        metric: ru
          ? `${Math.round(insertsPerSec)} INSERT/с (батч ${batchSize})`
          : `${Math.round(insertsPerSec)} INSERT/s (batch ${batchSize})`,
        description: ru
          ? 'Слишком частые мелкие вставки перегружают фоновые merge-процессы в ClickHouse.'
          : 'Frequent small inserts overwhelm ClickHouse background part merges.',
        solutions: ru
          ? [
              'Увеличить размер батча (1 000–10 000 строк за INSERT)',
              'Буферизовать события через Kafka Engine или async_insert',
            ]
          : [
              'Increase batch size (1,000–10,000 rows per INSERT)',
              'Buffer events via Kafka Engine or async_insert',
            ],
      });
    }
  }

  return warnings;
}
