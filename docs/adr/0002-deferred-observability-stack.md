# ADR 0002 — Defer Heavy Observability Stack (Splunk / Grafana / Prometheus) Beyond `v0.1.0`

- **File**: `docs/adr/0002-deferred-observability-stack.md` *(coexists with `0002-code-splitting-and-server-only-deps.md` from Phase 1)*
- **Status**: Accepted
- **Date**: 2026-12-23
- **Baseline**: Tag `v0.1.0` / deploy pack `28231fd`

## Context
The application already emits `X-Correlation-ID` (`server.ts:48-50`), discrete structured JSON events via `console.*`, and exposes `GET /api/v1/health` and `GET /api/v1/ready` (`server/routes/publicRoutes.ts:26,30`). Installing a full observability stack (**Splunk**, **Prometheus**, **Grafana**, **Loki**, **OpenTelemetry**) was considered before the first AWS launch.

## Decision
**Defer** Splunk, Grafana, Loki, Prometheus, and OpenTelemetry **out of the `v0.1.0` freeze**. For the initial production launch, rely strictly on:
- existing structured JSON stdout/stderr logs routed to **Amazon CloudWatch Logs**,
- ALB / ECS health checks against `GET /api/v1/ready`,
- basic CloudWatch metric filters and alarms (documented in `docs/observability-gaps.md`).

## Rationale
- Keeps the first AWS deployment small, simple, reversible, and cost-predictable (`~$29–$46/mo` MVP estimate in `docs/deployment.md`).
- Avoids adding runtime dependencies or heavy sidecar/TSDB memory pressure on a `0.25 vCPU / 0.5 GB` Fargate task or small EC2 host before real traffic is validated.
- Respects the `v0.1.0` freeze and avoids premature tooling lock-in.

## Consequences
- No historical dashboards, distributed traces, or field INP ingestion at day 0 — explicitly tracked as `PLANNED / NOT_INSTALLED` in `BACKLOG.md`.
- Trigger to revisit: sustained traffic growth (`> 50k` req/day), multi-task scaling, compliance/SIEM requirements, or incident triage exceeding `15 min` in CloudWatch.
