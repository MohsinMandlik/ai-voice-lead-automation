# Lead-to-Site-Visit Automation & Multilingual AI Voice Agent

Event-driven real-estate lead qualification system built with **self-hosted n8n**, **Node.js**, and **Sarvam AI** (`sarvam-105b-conversations`, `bulbul:v4-flash`, `saaras:v2`).

## Overview

The pipeline automates lead intake through site-visit confirmation while keeping commercial pricing and closing under human Sales Manager control:

1. **Multi-Channel Intake & Deduplication (`WF-01`)**: Normalizes inbound webhooks from web forms, Meta ads, property portals, and WhatsApp; deduplicates against CRM records by normalized phone number.
2. **Multilingual Qualification (`WF-02` + `voice_studio/`)**: Qualifies prospects in 5 languages (`en-IN`, `kn-IN`, `hi-IN`, `te-IN`, `ta-IN`) across 6 attributes (`property_type`, `location`, `budget`, `purpose`, `timeline`, `visit_readiness`).
3. **Scoring, Routing & Recovery (`WF-03`–`WF-06`, `WF-00`)**: Scores leads on `Intent (Hot/Standard)` x `Visit-Readiness (Warm/Cold)`, enforces `1 outbound message/day` caps and global `STOP` opt-outs, schedules site visits, and tracks no-shows and post-visit CRM outcomes.

## System Architecture

```mermaid
flowchart LR
    IN["Inbound Sources<br/>(Forms, Ads, Portals, WhatsApp)"] --> WF01["WF-01: Intake & Phone Dedup"]
    WF01 --> WF02["WF-02: Qualification & STOP Guard"]
    WF02 <-->|"Voice / STT+LLM+TTS"| VOICE["Sarvam AI + Exotel"]
    WF02 -->|2x Clarify / Out-of-Scope| WF00["WF-00: Error & SLA Escalation"]
    WF02 --> WF03["WF-03: Match, Score & Route"]
    WF03 -->|Standard+Cold| WF04["WF-04: 5-Step Nurture"]
    WF03 -->|Hot+Warm / Standard+Warm| WF05["WF-05: Site Visit & Reminders"]
    WF03 -->|Hot+Cold| SM["Sales Manager Call (No Bot)"]
    WF05 --> WF06["WF-06: Post-Visit Outcome Handoff"]
```

## Key Engineering Trade-offs

- **Deterministic State Before AI (`ADR-006`)**: Frequency caps (`max 1 msg/day`), `STOP` opt-out enforcement, phone deduplication, retry windows (`2x` within `9am–9pm IST`), and routing quadrants run inside deterministic n8n nodes (`If`, `Switch`, `Code`). The LLM is bounded strictly to dialogue generation and attribute extraction.
- **2-Attempt Escalation Cap (`BRULE-QUAL-006`)**: If a caller remains unclear or asks out-of-scope questions after 2 clarification attempts, the agent routes to a human callback task rather than risking hallucinated pricing or legal answers.
- **Data Sovereignty & Credential Isolation**: Designed for self-hosted n8n in Docker. All exported workflow JSONs in [`08_N8N_WORKFLOWS/`](./08_N8N_WORKFLOWS/) contain zero credentials or PII.
- **Mock-First Validation (`ADR-005`)**: Phase 1 workflows run against synthetic payloads (`active: false` by default) to verify branching and edge cases prior to binding live CRM, WhatsApp BSP, and Exotel credentials.

## n8n Workflow Modules (`08_N8N_WORKFLOWS/`)

| ID | Workflow | Trigger | Export |
| :--- | :--- | :--- | :--- |
| `WF-00` | Global Error, Send-Fail & Escalation Handler | `Error Trigger` + `Schedule` (4h) | [WF-00_global-error-escalation-handler.json](./08_N8N_WORKFLOWS/WF-00_global-error-escalation-handler.json) |
| `WF-01` | Lead Intake, Normalization & Phone Dedup | `Webhook` (`/vayu-infra-mock/lead-intake`) | [WF-01_lead-intake-dedup.json](./08_N8N_WORKFLOWS/WF-01_lead-intake-dedup.json) |
| `WF-02` | Qualification Orchestrator (WhatsApp + Voice + STOP) | `Webhook` + `Execute Workflow` | [WF-02_qualification-orchestrator.json](./08_N8N_WORKFLOWS/WF-02_qualification-orchestrator.json) |
| `WF-03` | Project Matching, 2-Axis Scoring & Routing | `Webhook` + `Execute Workflow` | [WF-03_project-matching-routing.json](./08_N8N_WORKFLOWS/WF-03_project-matching-routing.json) |
| `WF-04` | Standard+Cold Nurture & Revisit Scheduler | `Webhook` + `Execute Workflow` | [WF-04_standard-cold-nurture-revisit.json](./08_N8N_WORKFLOWS/WF-04_standard-cold-nurture-revisit.json) |
| `WF-05` | Site Visit Booking, Confirmations & No-Show Loop | `Webhook` + `Execute Workflow` | [WF-05_site-visit-booking-noshow.json](./08_N8N_WORKFLOWS/WF-05_site-visit-booking-noshow.json) |
| `WF-06` | Post-Visit Outcome Watcher & Closing Handoff | `Webhook` + `Execute Workflow` | [WF-06_post-visit-outcome-handoff.json](./08_N8N_WORKFLOWS/WF-06_post-visit-outcome-handoff.json) |

## Voice Qualification Prototype (`voice_studio/`)

A zero-dependency Node.js server and Web Audio client for testing live multilingual calls and recording two-way `.wav` audio locally before PSTN/Exotel cutover:

- **Voice Pipeline**: Browser `SpeechRecognition` + `1.2s` silence auto-endpointing -> `sarvam-105b-conversations` (`max_tokens: 140`) with rule-based fallback (`dialog_manager.js`) -> `bulbul:v4-flash` (`24kHz`).
- **Local Setup** (requires Node.js 18+):
  ```bash
  cp .env.example .env
  # Add SARVAM_API_KEY to .env
  node voice_studio/server.js
  ```
  Open `http://localhost:3000` in Chrome or Edge.

## Documentation

- [`01_PROJECT_CONTEXT/`](./01_PROJECT_CONTEXT/) — Project scope, PRD, and Business Requirements (`BR-*`).
- [`02_ARCHITECTURE/`](./02_ARCHITECTURE/) — Topology, data flow state machine, and canonical data dictionary.
- [`03_BUSINESS_LOGIC/`](./03_BUSINESS_LOGIC/) — Authoritative business rules (`BRULE-*`) and workflow catalog.
- [`04_INTEGRATIONS/`](./04_INTEGRATIONS/) — External API inventory and Phase 2 onboarding checklist.
- [`05_TESTING/`](./05_TESTING/) — Validation strategy and synthetic execution test results (`Executions 88–101`).
- [`06_DEPLOYMENT/`](./06_DEPLOYMENT/) — Self-hosted n8n runtime, release checklist, and rollback procedure.
- [`07_DECISIONS/`](./07_DECISIONS/) — Architecture Decision Records (`ADR-001`–`ADR-006`) and Phase 2 handover blockers.
