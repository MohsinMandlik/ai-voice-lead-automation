# System Architecture

## 1. Design Principles

1. **Deterministic Core Around Bounded AI (`ADR-007`)**: Deduplication, `max 1 msg/day` frequency caps, `STOP` opt-outs, retry counts, routing quadrants, and SLA escalation checks execute deterministically in n8n (`If`, `Switch`, `Code` nodes). LLMs are restricted to conversational NLU/NLG and entity extraction.
2. **Modular Sub-Workflows**: Pipeline stages are split across `WF-00` through `WF-06` with a shared global error handler (`WF-00`) rather than a monolithic graph.
3. **Reuse Existing CRM (`ADR-003`)**: Treat the client CRM as the authoritative system of record; sync state over REST APIs/webhooks without duplicating master tables.
4. **Idempotency & Secret Isolation**: Propagate `correlation_id` and `idempotency_key` across webhook hops; keep all API keys in n8n's encrypted credential store or `.env` (never in workflow JSONs).

## 2. Component Overview

| Layer | Component | Responsibility |
| :--- | :--- | :--- |
| **Orchestration** | Self-hosted n8n (Docker) | Webhook ingestion, branching, scheduling, retry queues, and CRM sync |
| **Voice AI** | Sarvam AI (`sarvam-105b-conversations`, `bulbul:v4-flash`, `saaras:v2`) | Multilingual voice qualification (`en-IN`, `kn-IN`, `hi-IN`, `te-IN`, `ta-IN`) |
| **Telephony** | Exotel (Phase 2 target) | Outbound/inbound SIP & WebSocket media streaming to voice runtime |
| **CRM** | Client CRM REST API (Phase 2 target) | Lead store, project/nearby-area catalog, site-visit tasks, and `outcome_status` |
| **Messaging** | WhatsApp Business API (Phase 2 target) | Template dispatches, interactive quick-replies, and inbound webhook events |

## 3. Logical Topology

```mermaid
flowchart LR
    subgraph IN["Inbound Lead Sources"]
        LS["Forms / Meta Ads / Portals / WhatsApp / Walk-in"]
    end

    subgraph N8N["n8n Orchestration Core"]
        direction TB
        ING["WF-01: Intake & Phone Dedup"]
        QUAL["WF-02: Qualification & STOP Guard"]
        MATCH["WF-03: Project Match, Score & Route"]
        NURT["WF-04: Standard+Cold Nurture"]
        VISIT["WF-05: Site Visit & No-Show Loop"]
        POST["WF-06: Post-Visit Outcome Handoff"]
        ERR["WF-00: Global Error & SLA Escalation"]
    end

    subgraph EXT["External Services (Mocked in Phase 1 / Live in Phase 2)"]
        CRM["Client CRM API"]
        WA["WhatsApp Business API"]
        VOICE["Sarvam AI + Exotel Voice"]
    end

    LS -->|"Webhook"| ING
    ING --> QUAL
    QUAL <-->|"Voice / STT+LLM+TTS"| VOICE
    QUAL --> MATCH
    MATCH --> NURT
    MATCH --> VISIT
    VISIT --> POST

    ING <--> CRM
    MATCH <--> CRM
    POST <--> CRM
    QUAL <--> WA
    NURT <--> WA
    VISIT <--> WA

    ING -.-> ERR
    QUAL -.-> ERR
    MATCH -.-> ERR
    NURT -.-> ERR
    VISIT -.-> ERR
    POST -.-> ERR
```
