# Testing Strategy & Verification Results

## 1. Validation Layers

1. **Static Schema & Graph Checks**: Verify node `typeVersion` compatibility (`n8n 2.36+`), valid branch connections, and expression syntax across `WF-00`–`WF-06`.
2. **Boundary & Idempotency Testing**: Validate missing optional fields, duplicate phone webhooks, `STOP` opt-outs, and `max 1 outbound message/day` rate-limit deferral.
3. **Failure Path Testing**: Verify retry behavior (`2x` `9am–9pm` voice retry, WhatsApp fallback) and `WF-00` error routing.
4. **Synthetic Data Policy**: All test fixtures use placeholder contacts (`Test Lead`, `+910000000001`–`+910000000011`, `MOCK-*`) with zero real customer PII.

## 2. Phase 1 Synthetic End-to-End Execution Results

Executed locally against isolated self-hosted n8n (`2.36.7`) using synthetic webhook payloads on `/webhook/vayu-infra-mock/*`. All workflows were deactivated (`active: false`) immediately following verification.

| # | Scenario | Entry / Chain | Exec IDs | Verified Result |
| :--- | :--- | :--- | :--- | :--- |
| 1 | New lead intake | `WF-01` | `88` | `crm_action: "CREATED_NEW_LEAD"`, `status: "WELCOME_SENT_AWAITING_PREFERENCE_REPLY"` |
| 2 | Duplicate phone detection | `WF-01` | `89` | `phone_exists_in_crm: true`, `crm_action: "MERGED_INTO_EXISTING_LEAD"` |
| 3 | `STOP` opt-out | `WF-02` | `90` | `opt_out_stop: true`, `action: "REMOVED_FROM_ALL_SEQUENCES"` |
| 4 | Global `1 msg/day` cap | `WF-04` | `91` | `nurture_action: "DEFER_DAILY_CAP"`, `outbound_sent: false` |
| 5 | `Hot + Cold` routing | `WF-01 -> WF-02 -> WF-03` | `92, 93, 94` | `route_quadrant: "HOT_COLD"`, `bot_sequence_suppressed: true`, `sales_manager_notified: true` |
| 6 | `Standard + Cold` nurture | `WF-03 -> WF-04` | `95, 96` | `route_quadrant: "STANDARD_COLD"`, `nurture_step: 1`, `status: "NURTURE_STEP_1_SENT"` |
| 7 | `Maybe` post-visit follow-up | `WF-06` | `97` | `status: "MAYBE_CRM_MANAGER_TASK_CREATED"`, `task_due_days: "3-5"`, `automated_lead_message_sent: false` |
| 8 | First no-show | `WF-06` | `98` | `status: "NO_SHOW_RESCHEDULE_PROMPT_SENT"`, `max_attempts: 1` |
| 9 | Repeat no-show | `WF-06` | `99` | `status: "REPEAT_NO_SHOW_HANDED_TO_SALES_MANAGER"`, `human_judgment_required: true` |
| 10 | 2-clarify human escalation | `WF-02` | `100` | `completeness_state: "AI_CONFUSION_OUT_OF_SCOPE"`, `status: "URGENT_CRM_CALLBACK_TASK_CREATED"` |
| 11 | Site-visit booking smoke test | `WF-05` | `101` | `status: "VISIT_BOOKED_PRE_VISIT_CHECK_SCHEDULED"` |

## 3. Voice Dialog Unit Verification

`voice_studio/dialog_manager.js` handles deterministic state transitions and fallback edge cases across all 5 languages:
- **Opt-out detection** (`not interested`, `stop`, `ಬೇಡ`, `नहीं चाहिए`, `వద్దు`, `வேண்டாம்`) -> sets `OPT_OUT` and terminates call cleanly.
- **Objection pivoting** -> handles low budget (`<40L`), apartment vs. villa-plot preference, off-zone locations, and Sunday reschedule requests.
- **2-attempt scope cap (`BRULE-QUAL-006`)** -> redirects off-topic queries on attempt 1 and flags `AI_CONFUSION_HANDOFF` on attempt 2.
