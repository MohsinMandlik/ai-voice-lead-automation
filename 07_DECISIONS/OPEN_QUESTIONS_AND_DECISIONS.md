# Architecture Decisions & Open Integration Items

## 1. Architecture Decision Records (`ADR-*`)

### ADR-001 — Self-Hosted n8n Orchestration
- **Decision**: Use self-hosted n8n (Docker) as the central workflow engine.
- **Rationale**: Full data sovereignty for lead PII, native visual debugging/retries, and predictable self-hosted execution economics compared to per-task SaaS automation platforms.

### ADR-002 — Reuse Existing Client CRM
- **Decision**: Integrate with the existing client CRM over REST APIs/webhooks rather than building a standalone custom database.
- **Rationale**: Keeps the sales team's existing pipeline UI, permissions, and reporting as the single source of truth.

### ADR-003 — Sarvam AI for Multilingual Voice Qualification
- **Decision**: Use Sarvam AI (`sarvam-105b-conversations`, `bulbul:v4-flash`, `saaras:v2`) for voice calling across English (`en-IN`), Kannada (`kn-IN`), Hindi (`hi-IN`), Telugu (`te-IN`), and Tamil (`ta-IN`).
- **Rationale**: Superior Indian regional prosody, native code-switching (`Hinglish`/`Kanglish`), and lower cost/latency over generic Western voice providers.

### ADR-004 — Exotel Cloud Telephony
- **Decision**: Pair Sarvam AI with Exotel for Indian PSTN outbound/inbound voice streaming.
- **Rationale**: Supports local virtual numbers, DLT/TRAI compliance workflows, and WebSocket audio streaming.

### ADR-005 — Mock-First Phase 1 Validation
- **Decision**: Build and validate all 7 n8n workflows (`WF-00`–`WF-06`) using synthetic payloads (`active: false`) prior to receiving live client credentials.
- **Rationale**: Proves branching logic, deduplication, frequency caps, and no-show loops early without risking accidental messages to real prospects.

### ADR-006 — Deterministic Core Around Bounded AI
- **Decision**: Keep business-critical rules (`STOP` opt-out, `max 1 msg/day`, phone dedup, retry quotas, scoring quadrants, SLA escalations) in deterministic n8n nodes; restrict AI to conversational NLU/NLG and entity extraction.
- **Rationale**: Prevents LLM hallucinations from violating compliance caps or routing rules.

---

## 2. Phase 2 Production Handover Blockers

| ID | Dependency | Required Before Go-Live |
| :--- | :--- | :--- |
| `BLK-001` | Client CRM API Access | Production base URL, auth token, and custom field ID mapping (`name`, `phone`, `outcome_status`, `nearby_area`) |
| `BLK-002` | WhatsApp BSP & Templates | Approved BSP credentials, sender number, and Meta-approved templates for opener, nurture, and reminders |
| `BLK-003` | Exotel Provisioning | Verified ExoPhone number, SIP/WebSocket voicebot applet setup, and TRAI/DND registration check |
| `BLK-004` | Public HTTPS Ingress | Domain + TLS reverse proxy for live webhook callbacks (`CRM`, `WhatsApp`, `Exotel`) |
| `BLK-005` | Live Project Catalog | Authoritative project pricing, inventory, and `"nearby area"` tags |
