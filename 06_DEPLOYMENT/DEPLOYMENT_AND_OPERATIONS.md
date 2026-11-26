# Deployment & Operations Runbook

## 1. Runtime Architecture

- **Orchestrator**: Self-hosted n8n (`n8nio/n8n:2.36.7`) running in Docker for full data sovereignty.
- **Ingress**: Production webhooks require HTTPS termination via reverse proxy (Nginx / Caddy / Cloudflare Tunnel) with signature header validation.
- **Persistence**: Production deployment should back n8n with PostgreSQL and schedule automated backups for both the database and `N8N_ENCRYPTION_KEY` (required to decrypt stored credentials).

## 2. Draft vs. Active Lifecycle

1. Imported workflows from `08_N8N_WORKFLOWS/` start **inactive** (`active: false`).
2. Activate sub-workflow dependencies **bottom-up** (`WF-06 -> WF-05 -> WF-04 -> WF-03 -> WF-02 -> WF-01`, plus `WF-00` global error handler) only after binding verified Phase 2 credentials.
3. Never test live messaging or telephony endpoints inside production workflows without an isolated sandbox target.

## 3. Release Checklist

- [ ] Bind production CRM, WhatsApp BSP, Sarvam AI, and Exotel credentials in n8n Credentials store.
- [ ] Verify webhook shared-secret / HMAC authentication on public ingress URLs.
- [ ] Confirm `EXECUTIONS_DATA_PRUNE` and retention age align with privacy/PII retention policy.
- [ ] Verify `WF-00` error alerting target (Slack/Email) is connected and tested.
- [ ] Run end-to-end smoke tests on staging payloads and verify execution logs before enabling live lead sources.

## 4. Rollback Procedure

1. Deactivate the impacted workflow immediately in n8n to halt incoming webhook or cron executions.
2. Inspect failed execution payloads and node errors in the n8n Executions log.
3. Re-import the last verified JSON baseline from `08_N8N_WORKFLOWS/` if graph drift occurred, re-run synthetic validation, and re-activate.
