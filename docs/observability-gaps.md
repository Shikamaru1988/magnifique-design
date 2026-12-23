# Observability Gaps & Phased Roadmap — MAGNIFIQUE DESIGN

Status: **Documentation only** (baseline freeze `v0.1.0` + deployment pack `28231fd`). No observability package or collector has been installed yet.

---

## 1. Inventory: Existing Signals vs Missing Capabilities

### What Already Exists `[INSPECTÉ]`
| Capability | Location | Details |
|---|---|---|
| Request correlation ID | `server.ts:48-50` | Generates `crypto.randomUUID()`, attaches `req.correlationId` and `X-Correlation-ID` response header; echoed in error payloads (`server.ts:181-189`, `server/middleware/auth.ts:315-409`, `server/routes/adminRoutes.ts:42-53`). |
| Structured JSON event logs (stdout/stderr) | `server.ts:188,402-404,413,418-420`; `server/services/documentIntelligence.ts:376-378`; `server/routes/adminRoutes.ts:47-50`; `server/routes/documentRoutes.ts:114-116,284-286`; `server/stores/awsDynamoStore.ts:101-103`; `server/middleware/auth.ts:128-130` | Emits discrete JSON lines (`api_error`, `server_started`, `server_stopping`, `store_flush_failed`, `gemini_doc_parse`, `admin_passcode_rejected`, `doc_parse_failed`, `document_upload_storage_error`, `dynamodb_write_error`, `admin_bootstrap_fallback_active`). |
| Container / probe endpoints | `server/routes/publicRoutes.ts:26,30`; `infra/nginx.web.conf:10` | `GET /api/v1/health` (liveness), `GET /api/v1/ready` (readiness — verifies `store.getPublicLots()`), `GET /healthz` (nginx SPA fallback container). |
| Local container log rotation | `docker-compose.yml` *(legacy SSM fallback)*; `infra/Dockerfile.api` | Stdout/stderr captured by Docker/ECS log driver; no off-host retention configured in repo. |
| Privacy-first client analytics hook | `src/lib/analytics.ts:2,19,23,53,70` | Zero-cookie `CustomEvent('md:analytics')`; consent defaults to `'denied'`; no external collector endpoint. |

### What Is Missing `[MESURÉ]` (`0` hits in `package.json` & repo configs)
| Domain | Missing Component | Impact / Blind Spot |
|---|---|---|
| **Log centralization** | No CloudWatch Logs group retention/filters IaC, no **Vector / Fluent Bit / Promtail → Loki / Splunk** pipeline | Logs disappear with ephemeral containers; cannot search cross-request histories by `correlationId`. |
| **HTTP access logs** | No per-request structured access logger (method, route template, status, latency ms, user-agent class) | No visibility into 4xx/5xx rate, slow endpoints, or bot bursts. |
| **Metrics & dashboards** | No **Prometheus** (`prom-client`), no **CloudWatch custom metrics**, no **Grafana** dashboards | Cannot trend p50/p95/p99 latency, quote submissions, Gemini parse latency/failure rate, or upload bytes. |
| **Distributed tracing & error tracking** | No **OpenTelemetry** SDK/collector, no **Sentry / AWS X-Ray / Datadog** | Unhandled client React errors (`ErrorBoundary`) and slow multi-step `/api/v1/documents/*` + Gemini calls lack spans/stack aggregation. |
| **Alerts & SLOs** | No SLO definitions, no error-budget policy, no SNS/PagerDuty/Slack alerts on 5xx, `/api/v1/ready` failure, or elevated `admin_passcode_rejected` | Outages or brute-force spikes are only noticed manually. |
| **Real-user Web Vitals (RUM)** | No live LCP/CLS/INP ingestion | Field INP remains `[BLOCKED]` until real user traffic telemetry is wired. |

---

## 2. Pragmatic Phased Roadmap

### Phase 1 — Managed Baseline (First Production Launch, Zero Heavy Stack)
- **Target**: AWS **CloudWatch Logs** + basic **CloudWatch Alarms** (native to ECS Fargate `awslogs` driver — zero extra containers, zero RAM overhead on app tasks).
- **Minimum additions (future PR)**:
  - Structured HTTP access log middleware emitting JSON (`correlationId`, `method`, `path`, `status`, `durationMs`).
  - Retention policy (`30` days app logs, `90` days security/audit logs) + metric filters for `api_error`, `admin_passcode_rejected`, `doc_parse_failed`, `dynamodb_write_error`.
  - Basic alarms → SNS email: ECS unhealthy task count `> 0`, ALB 5xx rate `> 2%` over 5 min, `GET /api/v1/ready` non-200.
  - Initial starter SLOs: API availability `99.5%` / month, `/api/v1/quotes/estimate` p95 `< 800 ms`, `GET /api/v1/ready` `99.9%`.

### Phase 2 — Optional Open-Source Stack (Trigger: Sustained Traffic / Multi-Service Growth)
- **Trigger to enter**: `> 50k` requests/day, multi-task autoscaling, or repeated incident debugging taking `> 15 min` with CloudWatch alone.
- **Options**:
  - **Logs**: **Vector** or **Grafana Alloy** shipping JSON stdout → **Grafana Loki** (object-storage backed on S3).
  - **Metrics & dashboards**: `prom-client` (or **OpenTelemetry** OTLP) → **Prometheus** (or Amazon Managed Service for Prometheus) → **Grafana**.
  - **Traces / client errors**: **OpenTelemetry** (Node + Web) → **Tempo** / **AWS X-Ray**; self-hosted **GlitchTip** or SaaS **Sentry** (free/dev tier) for React `ErrorBoundary` + Express exceptions.

### Phase 3 — Enterprise SIEM / APM (Trigger: Compliance, Public Tenders, Multi-Team Ops)
- **Trigger to enter**: formal enterprise SLA (`≥ 99.9%`), SOC 2 / ISO 27001 / Moroccan public-sector audit requirements, or dedicated security operations team.
- **Options**: **Splunk Cloud**, **Datadog**, or **New Relic** (log retention, SIEM correlation on `admin_*` events, full-stack APM, synthetic uptime probes).

---

## 3. Hosting & Resource Constraints `[INSPECTÉ]`
- **Do NOT colocate Loki / Prometheus / Grafana / Splunk on a small EC2 instance or inside the `0.25 vCPU / 0.5 GB` Fargate MVP task.** Running a JVM/TSDB stack on a tiny single instance starves Node.js memory, risks OOM kills during PDF/DXF/Gemini parsing, and complicates rollback.
- Start with **CloudWatch Logs + Alarms** (off-host, pay-per-GB, zero local footprint). Only introduce a dedicated observability host or managed service once traffic and budget justify it.
