# Product Requirements — Lead-to-Site-Visit Automation

## 1. Problem Statement

Manual presales telecalling and fragmented lead intake across ads, property portals, and WhatsApp cause delayed first-response times, duplicate CRM entries, inconsistent qualification data, and dropped site-visit follow-ups.

## 2. Functional Requirements

| ID | Stage | Requirement |
| :--- | :--- | :--- |
| `FR-01` | **Lead Capture** | Ingest inbound leads via webhooks/forms from 5 channels into a normalized internal payload. |
| `FR-02` | **Deduplication** | Check CRM by normalized phone number; merge inquiries onto existing contacts or create new records. |
| `FR-03` | **Multilingual Qualification** | Capture 6 attributes (`property_type`, `location`, `budget`, `purpose`, `timeline`, `visit_readiness`) via WhatsApp chat or AI voice call (`en-IN`, `kn-IN`, `hi-IN`, `te-IN`, `ta-IN`). |
| `FR-04` | **Scoring & Routing** | Match `budget + location + type` against live projects; score on `Hot/Standard` x `Warm/Cold` and assign by region/availability. |
| `FR-05` | **Site Visit Scheduling** | Schedule confirmed site visits, dispatch location pin/brochure, and handle day-before `Yes/No` confirmation checks. |
| `FR-06` | **Nurture & Recovery** | Run 5-step WhatsApp nurture (`max 1 msg/day`) for `Standard+Cold`, 1st no-show reschedule prompt, and 3–6 month soft revisit. |
| `FR-07` | **Post-Visit Handoff** | Watch CRM `outcome_status` (`Yes` -> welcome kit + Sales Manager closing; `Maybe` -> 3–5d RM follow-up task; `No` -> long-term nurture). |

## 3. Non-Functional Requirements

- **Idempotency**: Webhook retries must not create duplicate CRM records or duplicate outbound messages (`correlation_id` + `idempotency_key`).
- **Compliance & Opt-Out**: Immediate global sequence removal on `"STOP"` / opt-out, strict `max 1 outbound message/day` frequency cap, and TRAI/DND consent verification prior to production rollout.
- **Safety & Escalation**: Separate deterministic state transitions from LLM dialogue; escalate to human callback after 2 failed clarification attempts.
- **Out of Scope**: Custom CRM replacement, automated discount/payment-plan negotiation, and post-handoff closing workflows.
