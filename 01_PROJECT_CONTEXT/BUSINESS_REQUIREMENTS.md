# Business Requirements Register (`BR-*`)

Core functional and compliance requirements derived from the client sales operations workflow.

## 1. Ingestion, Deduplication & Qualification

| ID | Domain | Specification |
| :--- | :--- | :--- |
| `BR-001` | Lead Sources | Accept leads from Walk-in/Referral, Meta Ads, Property Portals, Direct WhatsApp, and Website Forms. |
| `BR-002` | Location Capture | Present broad-zone quick-replies first; match free-text landmarks against CRM `"nearby area"` tags; escalate unresolved cases. |
| `BR-003` | Deduplication | Lookup CRM by phone number; merge into existing lead or create new record with `name`, `phone`, `source`, `campaign_ad`. |
| `BR-004` | Missing Name | Prompt for customer name during welcome exchange when omitted (e.g., direct WhatsApp inbound). |
| `BR-005` | Instant Welcome | Send immediate WhatsApp opener (`"Welcome! Are you looking for a plot or an apartment?"`) offering chat or voice call. |
| `BR-006` | Voice Trigger | Initiate AI voice qualification immediately when customer selects `Call`. |
| `BR-007` | Call Retry & Fallback | Retry unanswered calls `2x` during business hours (`9am–9pm`); fall back to WhatsApp text qualification if still unanswered. |
| `BR-008` | Qualification Schema | Capture 6 attributes: `property_type`, `location`, `budget`, `purpose`, `timeline`, and `visit_readiness`. |
| `BR-009` | Completeness Rules | `None` -> 2 gentle nudges (`1/day max`) -> unqualified nurture; `Partial` -> proceed as `best-effort match` if `budget + location` captured, else re-ask; `Full` -> save to CRM. |
| `BR-010` | Clarification Cap | Escalate when lead asks out-of-scope questions or remains unclear after `2 clarify attempts`. |
| `BR-011` | Human Handoff | Attempt live transfer to support; if unanswered, send holding reply and create urgent CRM callback task. |

## 2. Matching, Scoring & Routing

| ID | Domain | Specification |
| :--- | :--- | :--- |
| `BR-012` | Project Matching | Match `budget + location + property_type` against active project inventory and share matched options. |
| `BR-013` | No-Match Handling | Flag unmatched leads to Sales/CRM Manager for manual review and return a non-committal holding reply. |
| `BR-014` | Two-Axis Scoring | Score qualified leads on `Intent (Hot / Standard)` x `Visit-readiness (Warm / Cold)`. |
| `BR-015` | Quadrant Routing | `Hot+Warm` -> priority track; `Hot+Cold` -> Sales Manager personal call (no bot sequence); `Standard+Warm` -> normal visit scheduling; `Standard+Cold` -> automated nurture. |
| `BR-016` | Owner Assignment | Auto-assign leads to CRM/Sales Manager by region and availability. |
| `BR-017` | SLA Escalation | Scheduled check flags leads untouched in CRM beyond SLA window (`24–48h` baseline; `>2h` hot-lead SLA pending confirmation). |

## 3. Nurture, Site Visits & Compliance

| ID | Domain | Specification |
| :--- | :--- | :--- |
| `BR-018` | Nurture Sequence | 5-step WhatsApp sequence (`max 1 msg/day`); positive reply moves to Warm; non-responders move to long-term nurture (`3–6 month` soft revisit). |
| `BR-019` | Site Visit Booking | Confirm slot, send confirmation + location pin/brochure + reminders; flag immediate message send failures for manual check. |
| `BR-020` | Pre-Visit Check | Day-before `Yes/No` check: `Yes` confirms, `No` reschedules, no reply -> 1 nudge -> escalate to CRM Manager call. |
| `BR-021` | No-Show Recovery | 1st no-show -> 1 automated reschedule attempt; repeat no-show -> Sales Manager manual review. |
| `BR-022` | Post-Visit Outcome | Watch CRM `outcome_status`: `Yes` -> brochure welcome kit + Sales Manager handoff; `Maybe` -> 3–5 day personal follow-up task (no bot message); `No` -> long-term nurture. |
| `BR-023` | Global Opt-Out (`STOP`) | Immediately halt and remove contact from all automated sequences upon `"STOP"` or opt-out intent. |
| `BR-024` | Frequency Cap | Enforce `max 1 outbound message/day` per lead across automated sequences. |
| `BR-025` | Pricing Boundary | Custom discounts, pricing, and payment-plan negotiation remain strictly with the Sales Manager. |
