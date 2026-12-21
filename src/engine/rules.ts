import type { ArchNodeData, NodeEvalResult, ResourceMetric, RuleWarning } from './types';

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
  >
): RuleWarning[] {
  const warnings: RuleWarning[] = [];
  const label = data.label;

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
      title: isCrit ? 'Потолок пропускной способности сети' : 'Высокая загрузка сети',
      metric: `${Math.round(net.utilization * 100)}% (${net.usedText} / ${net.limitText})`,
      description:
        'Сеть узла близка к насыщению. При росте payload или RPS пакеты начнут ставиться в очередь и появятся таймауты.',
      solutions: [
        'Включить сжатие gzip / Brotli для ответов',
        'Перейти с JSON на бинарный протокол (gRPC / Protobuf)',
        'Добавить CDN для статики и кэшируемых ответов',
        'Уменьшить размер payload (пагинация, проекция полей)',
      ],
    });
  }

  // 2. CPU rule
  const cpu = getMetric('cpu');
  if (cpu && cpu.utilization >= 0.7) {
    const isCrit = cpu.utilization >= 0.95;
    const runtimeHint =
      data.runtime === 'nodejs'
        ? 'Для Node.js тяжелый CPU блокирует Event Loop — вынесите задачи в worker_threads или отдельный сервис.'
        : data.runtime === 'python-sync' || data.runtime === 'python-async'
          ? 'Для Python рассмотрите увеличение числа воркеров или вынос горячих участков на Go/Rust.'
          : data.dbType === 'redis'
            ? 'Redis однопоточный: проверьте отсутствие тяжелых команд (KEYS *, большие HGETALL).'
            : 'CPU утилизация вызывает нелинейный рост задержек по закону очередей M/M/1.';

    warnings.push({
      id: makeId(nodeId, 'cpu', 'util'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'cpu',
      title: isCrit ? 'Перегрузка CPU' : 'Высокая нагрузка на CPU',
      metric: `${Math.round(cpu.utilization * 100)}% (${cpu.usedText} / ${cpu.limitText})`,
      description: runtimeHint,
      solutions: [
        'Увеличить число реплик (горизонтальное масштабирование) или vCPU',
        'Оптимизировать сериализацию, криптографию и парсинг на горячем пути',
        data.kind === 'database'
          ? 'Добавить недостающие индексы и убрать тяжелые JOIN'
          : 'Включить кэширование (Redis) перед сервисом',
      ],
    });
  }

  // 3. Concurrency / Connection Pool rule (Little's Law)
  const conc = getMetric('concurrency');
  if (conc && conc.utilization >= 0.7) {
    const isCrit = conc.utilization >= 0.95;
    const solutions =
      data.dbType === 'postgres'
        ? [
            'Поставить PgBouncer (transaction pooling) перед PostgreSQL',
            'Уменьшить время удержания транзакций в приложении',
            'Добавить Read-реплику для разгрузки чтения',
          ]
        : data.runtime === 'php-fpm'
          ? [
              'Увеличить pm.max_children (проверив лимит RAM)',
              'Сократить время ответов от БД и внешних API (асинхронные очереди)',
            ]
          : [
              'Увеличить размер пула соединений / число воркеров',
              'Снизить latency W (оптимизация запросов, кэш)',
              'Ввести backpressure / rate limiting и таймауты',
            ];

    warnings.push({
      id: makeId(nodeId, 'concurrency', 'pool'),
      nodeId,
      nodeLabel: label,
      severity: isCrit ? 'critical' : 'warning',
      category: 'concurrency',
      title:
        data.kind === 'database'
          ? isCrit
            ? 'Исчерпание пула соединений БД'
            : 'Пул соединений БД близок к лимиту'
          : isCrit
            ? 'Исчерпание воркеров / конкурентности'
            : 'Высокая конкурентность (закон Литтла)',
      metric: `${Math.round(conc.utilization * 100)}% (L = ${Math.round(evalSummary.concurrencyL)} / ${conc.limitText})`,
      description: `По закону Литтла L = λ × W сейчас открыто ~${Math.round(evalSummary.concurrencyL)} одновременных контекстов. При переполнении пула новые запросы встанут в очередь.`,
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
      title:
        data.kind === 'database' || data.kind === 'cache'
          ? 'Working Set не помещается в RAM'
          : 'Высокое потребление памяти',
      metric: `${Math.round(ram.utilization * 100)}% (${ram.usedText} / ${ram.limitText})`,
      description:
        data.kind === 'database'
          ? 'Горячие данные и индексы вытесняются на диск — чтение резко деградирует по IOPS и задержке.'
          : data.kind === 'cache'
            ? 'Кэш скоро начнёт вытеснять ключи (eviction), из-за чего вырастет нагрузка на основную БД.'
            : 'Риск OOM Killer при пиковом RPS или буферизации больших ответов.',
      solutions:
        data.kind === 'database'
          ? [
              'Добавить Redis (cache-aside) для горячих запросов',
              'Увеличить RAM инстанса (shared_buffers / WiredTiger)',
              'Пересмотреть и удалить неиспользуемые индексы',
            ]
          : [
              'Увеличить объем RAM или число реплик',
              'Ограничить размер буферов / включить стриминг',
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
      title: isCrit ? 'Узкое место по Disk IOPS / WAL' : 'Высокая нагрузка на диск (IOPS)',
      metric: `${Math.round(iops.utilization * 100)}% (${iops.usedText} / ${iops.limitText})`,
      description:
        data.dbType === 'postgres'
          ? 'Интенсивная запись и промахи кэша упираются в fsync и лимиты дисковой подсистемы.'
          : 'Высокий поток операций ввода-вывода замедляет чтение и запись.',
      solutions: [
        'Вынести запись в очередь (Kafka / RabbitMQ) и писать батчами',
        'Увеличить IOPS диска (NVMe / provisioned IOPS)',
        'Проверить лишние индексы, замедляющие UPDATE/INSERT',
        'Рассмотреть шардирование или партиционирование',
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
      title: 'Лимит пропускной способности записи на диск',
      metric: `${Math.round(disk.utilization * 100)}% (${disk.usedText} / ${disk.limitText})`,
      description: 'Поток записываемых данных превышает комфортный лимит диска.',
      solutions: [
        'Включить батчинг и сжатие перед записью',
        'Вынести исторические данные в холодное хранилище (S3 / ClickHouse)',
        'Увеличить пропускную способность диска',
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
        title: 'Риск "Too many parts" в ClickHouse',
        metric: `${Math.round(insertsPerSec)} INSERT/с (батч ${batchSize})`,
        description:
          'Слишком частые мелкие вставки перегружают фоновые merge-процессы в ClickHouse.',
        solutions: [
          'Увеличить размер батча (1 000–10 000 строк за INSERT)',
          'Буферизовать события через Kafka Engine или async_insert',
        ],
      });
    }
  }

  return warnings;
}
