# Data Flow & State Lifecycle

## 1. End-to-End Pipeline Stages

```mermaid
flowchart TD
    S1["1. Inbound Lead Capture"] --> S2["2. Payload Normalization & Idempotency"]
    S2 --> S3["3. CRM Phone Deduplication"]
    S3 --> S4["4. Multilingual Qualification (WhatsApp / Voice)"]
    S4 --> S5["5. Project Matching, 2-Axis Scoring & Routing"]
    S5 --> S6["6. Site-Visit Booking & Pre-Visit Checks"]
    S6 --> S7["7. Visit Outcome & Post-Visit Handoff"]

    S1 -.-> ERR["WF-00 Error & Escalation Handler"]
    S2 -.-> ERR
    S4 -.-> ERR
    S6 -.-> ERR
```

## 2. Stage Contracts

1. **Inbound Capture (`WF-01`)**: Validates webhook signature/shape and attaches `received_at`, `source_channel`, and `correlation_id`.
2. **Deduplication (`WF-01`)**: Queries CRM by normalized phone number. Merges re-inquiries into existing contacts or creates a new lead record, then dispatches the instant WhatsApp opener.
3. **Qualification (`WF-02`)**:
   - Checks global `opt_out_stop` and `1 msg/day` caps before any outbound action.
   - Voice path: places AI call across 5 supported languages (`en-IN`, `kn-IN`, `hi-IN`, `te-IN`, `ta-IN`); unanswered calls retry `2x` (`9am–9pm`) before WhatsApp text fallback.
   - Completeness branching: `Full` -> CRM sync; `Partial` -> proceed as `best-effort match` if `budget + location` captured; `None` -> 2 nudges then unqualified nurture.
   - Escalation: 2 clarify failures or out-of-scope requests trigger human transfer / urgent CRM callback task.
4. **Matching & Routing (`WF-03`)**: Matches `budget + location + property_type` against active inventory and routes across `Hot/Standard` x `Warm/Cold`.
5. **Nurture (`WF-04`)**: Executes 5-step WhatsApp cadence (`max 1 msg/day`) for `Standard+Cold`, graduating positive replies to `Warm` and moving non-responders to `3–6 month` soft revisit.
6. **Site Visit & Post-Visit (`WF-05`, `WF-06`)**: Handles day-before `Yes/No` confirmation, 1st vs. repeat no-show branching, and CRM `outcome_status` (`Yes`, `Maybe`, `No`) handoffs.

## 3. Lead State Machine

```mermaid
stateDiagram-v2
    [*] --> Captured : Inbound webhook normalized
    Captured --> Qualifying : Dedup resolved
    Qualifying --> OptedOut : STOP received
    Qualifying --> Escalated : 2x clarify failure / out-of-scope
    Qualifying --> Qualified : Criteria captured
    Qualified --> Nurturing : Standard+Cold
    Qualified --> SalesFollowUp : Hot+Cold (manual call)
    Qualified --> VisitBooked : Hot+Warm / Standard+Warm
    Nurturing --> VisitBooked : Positive reply
    VisitBooked --> NoShow : Missed visit
    NoShow --> VisitBooked : 1st no-show rescheduled
    NoShow --> SalesFollowUp : Repeat no-show
    VisitBooked --> Attended : Check-in recorded
    Attended --> ClosingHandoff : Outcome = Yes
    Attended --> ManagerFollowUp : Outcome = Maybe (3-5d task)
    Attended --> LongTermNurture : Outcome = No
```
