# Business Rules (`BRULE-*`)

Deterministic and AI-bounded operating rules enforced across `WF-00`–`WF-06`.

## 1. Ingestion & Deduplication

- `BRULE-ING-001`: Accept inbound leads from five channels: Walk-in / Referral, Meta (FB/IG) Ads, Property Portals, Direct WhatsApp Inbound, and Website Enquiry Forms.
- `BRULE-ING-002`: Capture `Name`, `Phone`, `Source`, and `Campaign/Ad` on lead creation; prompt for `Name` during welcome exchange if absent.
- `BRULE-DEDUP-001`: Deduplicate strictly by normalized phone number; merge re-inquiries into existing lead records rather than creating duplicates.

## 2. Qualification, Voice Fallback & Escalation

- `BRULE-QUAL-001`: Dispatch instant WhatsApp welcome + opener (`"Welcome! Are you looking for a plot or an apartment?"`) offering text chat or voice call.
- `BRULE-QUAL-002`: If `Call` is selected, trigger AI voice qualification immediately. Retry unanswered calls `2x` within `9am–9pm` business slots; fall back to WhatsApp text if still unanswered.
- `BRULE-QUAL-003`: Capture 6 qualification fields: `property_type`, `location`, `budget`, `purpose`, `timeline`, and `visit_readiness`.
- `BRULE-QUAL-004`: Offer broad-zone options first; match free-text landmarks against CRM `"nearby area"` tags; escalate unresolved locations.
- `BRULE-QUAL-005`: Completeness routing:
  - `None`: 2 gentle nudges (`max 1/day`) -> unqualified nurture list (generic updates only).
  - `Partial`: if `budget + location` both captured, tag `best-effort match` and proceed; otherwise re-ask missing fields.
  - `Full`: persist to CRM and advance to matching/scoring.
- `BRULE-QUAL-006`: If lead asks out-of-scope questions or remains unclear after `2 clarify attempts`, attempt live support transfer; if unanswered, give holding reply and create urgent CRM callback task.
- `BRULE-QUAL-007`: Multilingual voice qualification supports 5 languages: English (`en-IN`, default), Kannada (`kn-IN`), Hindi (`hi-IN`), Telugu (`te-IN`), and Tamil (`ta-IN`), normalizing extracted attributes to English for CRM storage.

## 3. Matching, Scoring & Routing

- `BRULE-ROUTE-001`: Match `budget + location + property_type` against active CRM inventory; flag unmatched leads to Sales/CRM Manager for manual review without overpromising.
- `BRULE-ROUTE-002`: Two-axis scoring (`Intent: Hot / Standard` x `Visit-readiness: Warm / Cold`):
  - `Hot + Warm` -> Priority site-visit track.
  - `Hot + Cold` -> Sales Manager personal follow-up (bot sequences suppressed).
  - `Standard + Warm` -> Standard site-visit scheduling.
  - `Standard + Cold` -> 5-step automated WhatsApp nurture (`max 1 msg/day`).
- `BRULE-ROUTE-003`: Scheduled escalation check alerts managers for leads untouched in CRM beyond SLA (`24–48h` baseline).

## 4. Site Visit, No-Show & Post-Visit Handoff

- `BRULE-VISIT-001`: Day-before `Yes/No` confirmation: `Yes` confirms, `No` routes to reschedule, no reply triggers 1 nudge then CRM Manager call escalation.
- `BRULE-POST-001`: First no-show triggers 1 automated reschedule prompt (`Yes` re-books, no reply -> long-term nurture); repeat no-show routes to Sales Manager judgment.
- `BRULE-POST-002`: Post-visit CRM `outcome_status`:
  - `Yes` (Interested): send standard brochure welcome kit and hand off to Sales Manager for closing.
  - `Maybe` (Considering): create 3–5 day CRM Manager personal follow-up task (no automated lead message).
  - `No` (Not Interested): move to long-term nurture list (`3–6 month` soft revisit).

## 5. Compliance & Frequency Caps

- `BRULE-COMP-001`: Enforce `max 1 outbound message/day` per lead across automated sequences.
- `BRULE-COMP-002`: Immediately halt all active sequences on `"STOP"` or opt-out intent at any stage.
- `BRULE-COMP-003`: Custom discounts, pricing negotiation, and payment-plan exceptions remain strictly human-owned (Sales Manager).
