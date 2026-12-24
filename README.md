# ArchSim — Architecture Bottleneck Simulator

Interactive **Back-of-the-Envelope Estimator** built with React, TypeScript, Vite, Tailwind CSS, React Flow (`@xyflow/react`), and Zustand. Drag a single RPS slider and watch which node hits its ceiling first — connection pool, network bandwidth, CPU, RAM, or disk IOPS.

![ArchSim — CRUD: Node.js + Postgres bottleneck analysis](docs/screenshots/overview.png)

### Screenshots / Скриншоты

| `CRUD: Node.js + Postgres` | `PHP-FPM + External API` |
| --- | --- |
| ![CRUD: Node.js + Postgres](docs/screenshots/overview.png) | ![PHP-FPM + External API](docs/screenshots/preset-php-fpm-external.png) |

---

## English

### Features
- **DAG Traffic Evaluator**: Computes `RPS`, `Read/Write ratio`, `Fan-out`, `Cache Hit Ratio`, and `Network Bandwidth (Mbps)` across the entire graph in real time.
- **Little's Law & Queuing Theory**: Calculates active concurrency via `L = λ × W` and latency degradation using `M/M/1`: `W = W₀ / (1 - ρ)`.
- **Runtime Profiles**: Node.js (Fastify, Express, NestJS), Python (FastAPI, Litestar, Django, Flask, Celery), Go (Goroutines), and PHP (Nginx + PHP-FPM, Apache mod_php, Laravel, Symfony, Yii2).
- **Database Profiles**: PostgreSQL, ClickHouse (including *Too many parts* small-batch INSERT detection), Redis, and MongoDB.
- **Deterministic Rule Engine**: Generates actionable engineering recommendations (gzip/Brotli/gRPC, PgBouncer, Redis cache-aside, Kafka batching, read replicas, sharding).
- **Ready-to-use Presets**:
  1. `CRUD: Node.js + Postgres`
  2. `Go + Redis + Postgres`
  3. `Kafka + ClickHouse`
  4. `PHP-FPM + External API`
  5. `FastAPI + Celery + Postgres`
- **i18n**: Built-in **RU / EN** language switcher in the top bar.

### Quick Start
```bash
npm install
npm run dev
```

### Build
```bash
npm run build
```

---

## Русский

Интерактивный **архитектурный симулятор узких мест (Back-of-the-Envelope Estimator)** на базе React, TypeScript, Vite, Tailwind CSS, React Flow (`@xyflow/react`) и Zustand. Соберите граф сервисов и покрутите ползунок нагрузки RPS — визуализатор сразу покажет, что упрётся первым: пул соединений, сеть, CPU, RAM или диск (IOPS / WAL).

### Возможности
- **DAG Evaluator (движок расчёта)**: считает `RPS`, `Read/Write`, `Fan-out`, `Cache Hit Ratio` и `Network Bandwidth (Мбит/с)` на каждом узле и ребре в реальном времени.
- **Закон Литтла и теория очередей**: оценивает конкурентность по формуле `L = λ × W` и рост задержек по модели `M/M/1`: `W = W₀ / (1 - ρ)`.
- **Профили рантаймов**: Node.js (Fastify, Express, NestJS), Python (FastAPI, Litestar, Django, Flask, Celery), Go (Goroutines), PHP (Nginx + PHP-FPM, Apache mod_php, Laravel, Symfony, Yii2).
- **Профили БД**: PostgreSQL, ClickHouse (с проверкой риска *Too many parts* при мелких INSERT), Redis, MongoDB.
- **Rule Engine (рекомендатор)**: выдаёт конкретные советы при перегрузке (gzip/Brotli/gRPC, PgBouncer, Redis cache-aside, батчинг через Kafka, read-реплики, шардирование).
- **5 готовых пресетов**:
  1. `CRUD: Node.js + Postgres`
  2. `Go + Redis + Postgres`
  3. `Kafka + ClickHouse`
  4. `PHP-FPM + External API`
  5. `FastAPI + Celery + Postgres`
- **Локализация (i18n)**: встроенный переключатель **RU / EN** в верхней панели.

### Быстрый старт
```bash
npm install
npm run dev
```

### Сборка
```bash
npm run build
```
