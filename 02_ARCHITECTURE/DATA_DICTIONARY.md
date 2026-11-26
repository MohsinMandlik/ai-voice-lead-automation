# Data Dictionary

Canonical logical entities and payload fields used across `WF-00`–`WF-06`. Exact CRM custom field IDs are mapped per target tenant at onboarding (`Phase 2`).

## 1. Core Entities

| Entity ID | Entity | Primary Key / Dedupe Key | System of Record |
| :--- | :--- | :--- | :--- |
| `ENT-01` | Lead / Inquiry | `lead_id` / `phone` | Client CRM |
| `ENT-02` | Contact / Customer | `phone` (normalized E.164) | Client CRM |
| `ENT-03` | Site Visit | `visit_id` | Client CRM / Calendar |
| `ENT-04` | Project / Inventory | `project_id` | Client CRM |
| `ENT-05` | Interaction Log | `interaction_id` | Messaging / Voice / CRM |
| `ENT-06` | Task / Escalation | `task_id` | Client CRM |

## 2. n8n Envelope Metadata

| Field | Type | Description | PII |
| :--- | :--- | :--- | :--- |
| `correlation_id` | `string (UUID)` | Trace ID propagated across modular sub-workflows | No |
| `idempotency_key` | `string` | Deterministic hash preventing duplicate writes on retries | No |
| `received_at` | `string (ISO-8601)` | UTC ingestion timestamp | No |
| `source_channel` | `string` | `Walk-in/Referral`, `Meta Ads`, `Portal`, `WhatsApp`, `Website` | No |

## 3. Lead & Qualification Fields (`ENT-01` / `ENT-02`)

| Field | Type | Allowed Values / Notes | PII |
| :--- | :--- | :--- | :--- |
| `name` | `string` | Prospect name; requested on WhatsApp if omitted | Yes |
| `phone` | `string` | Primary deduplication key (masked in operational logs) | Yes |
| `campaign_ad` | `string` | Ad / campaign attribution tag | No |
| `property_type` | `enum` | `Plot`, `Villa`, `Apartment` | No |
| `location` | `string` | Zone or free-text landmark matched to `"nearby area"` tags | No |
| `budget` | `string` | Budget range (e.g., `50 - 60 Lakhs`) | No |
| `purpose` | `enum` | `Investment`, `Self-use` | No |
| `timeline` | `string` | Target purchase window (e.g., `Immediate`, `1 - 2 Months`) | No |
| `intent_tier` | `enum` | `Hot`, `Standard` | No |
| `visit_readiness` | `enum` | `Warm`, `Cold` | No |
| `preferred_language` | `enum` | `en-IN` (default), `kn-IN`, `hi-IN`, `te-IN`, `ta-IN` | No |
| `opt_out_stop` | `boolean` | Halts all automated sequences immediately when `true` | No |
| `last_outbound_at` | `string (ISO-8601)` | Used to enforce `max 1 outbound message/day` | No |

## 4. Site Visit Fields (`ENT-03`)

| Field | Type | Allowed Values / Notes | PII |
| :--- | :--- | :--- | :--- |
| `visit_status` | `enum` | `Scheduled`, `Confirmed`, `Rescheduled`, `No Show`, `Attended`, `Cancelled` | No |
| `no_show_count` | `integer` | `1` triggers 1 automated reschedule; `>= 2` escalates to Sales Manager | No |
| `outcome_status` | `enum` | Set on-site by RM: `Yes` (Interested), `Maybe` (3–5d follow-up), `No` (Not interested) | No |
| `scheduled_slot` | `string (ISO-8601)` | Confirmed visit date and time (`Asia/Kolkata`) | No |

## 5. PII & Logging Policy

Fields marked `PII = Yes` must be masked in Slack/alert payloads and never committed in test fixtures or workflow exports. Synthetic test runs use dummy placeholders (`+910000000001`, `Test Lead`).
