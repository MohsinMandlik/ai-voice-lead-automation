# Workflow Catalog (`08_N8N_WORKFLOWS/`)

Modular n8n workflow inventory. All exports in [`08_N8N_WORKFLOWS/`](../08_N8N_WORKFLOWS/) are sanitized (`active: false`, zero credentials or PII) and designed for self-hosted n8n `2.36+`.

## 1. Workflow Inventory

| ID | Name | Responsibility & Enforced Rules | Trigger | Export |
| :--- | :--- | :--- | :--- | :--- |
| `WF-00` | Global Error, Send-Fail & Escalation Handler | Central error capture, send-failure flagging, and `24–48h` untouched lead SLA escalation (`BR-017`) | `Error Trigger` + `Schedule` (4h) | [WF-00_global-error-escalation-handler.json](../08_N8N_WORKFLOWS/WF-00_global-error-escalation-handler.json) |
| `WF-01` | Lead Intake, Normalization & Phone Dedup | Multi-channel normalization, E.164 phone check, CRM merge/create, instant WhatsApp opener (`BR-001`–`005`) | `Webhook` (`/vayu-infra-mock/lead-intake`) | [WF-01_lead-intake-dedup.json](../08_N8N_WORKFLOWS/WF-01_lead-intake-dedup.json) |
| `WF-02` | Qualification Orchestrator (WhatsApp + Voice + STOP) | Chat vs. Call routing, 5-language Sarvam+Exotel voice mock, `2x` `9am–9pm` retry + WhatsApp fallback, 6-field completeness, `2`-clarify handoff, global `STOP` (`BR-006`–`011`, `BRULE-COMP-002`) | `Webhook` + `Execute Workflow` | [WF-02_qualification-orchestrator.json](../08_N8N_WORKFLOWS/WF-02_qualification-orchestrator.json) |
| `WF-03` | Project Matching, 2-Axis Scoring & Routing | Matches `budget + location + type` + `"nearby area"` tags; routes `Hot/Standard` x `Warm/Cold` quadrants (`BR-012`–`016`, `BR-019`) | `Webhook` + `Execute Workflow` | [WF-03_project-matching-routing.json](../08_N8N_WORKFLOWS/WF-03_project-matching-routing.json) |
| `WF-04` | Standard+Cold Nurture & Revisit Scheduler | Enforces `max 1 msg/day` cap across 5-step nurture sequence; graduates positive replies to `WF-05`; handles `3–6 month` soft revisit (`BR-018`, `BRULE-COMP-001`) | `Webhook` + `Execute Workflow` | [WF-04_standard-cold-nurture-revisit.json](../08_N8N_WORKFLOWS/WF-04_standard-cold-nurture-revisit.json) |
| `WF-05` | Site Visit Booking, Confirmations & No-Show Loop | Booking confirmation, send-fail check, day-before `Yes/No` confirmation, 1 nudge + CRM Manager escalation (`BR-019`–`021`) | `Webhook` + `Execute Workflow` | [WF-05_site-visit-booking-noshow.json](../08_N8N_WORKFLOWS/WF-05_site-visit-booking-noshow.json) |
| `WF-06` | Post-Visit Outcome Watcher & Closing Handoff | 1st vs. repeat no-show branching; CRM `outcome_status` (`Yes` closing kit + Sales Manager handoff; `Maybe` 3–5d task; `No` nurture) (`BR-021`–`025`) | `Webhook` + `Execute Workflow` | [WF-06_post-visit-outcome-handoff.json](../08_N8N_WORKFLOWS/WF-06_post-visit-outcome-handoff.json) |

## 2. Design Conventions

- **Naming**: `[VI-L2SV] <WF-ID> <Concise Name>`
- **Idempotency**: Every entry webhook assigns or reads `correlation_id` and `idempotency_key` before downstream mutations.
- **Compliance Guards**: `WF-02` and `WF-04` enforce global `opt_out_stop` and `last_outbound_at` (`1 msg/day`) checks prior to dispatching messages.
