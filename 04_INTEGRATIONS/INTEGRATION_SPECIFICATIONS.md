# Integration Specifications

External service contracts and onboarding requirements for transitioning Phase 1 mock workflows (`WF-00`–`WF-06`) to Phase 2 production endpoints.

## 1. Integration Inventory

| ID | System | Purpose | Auth Mechanism | Phase 1 Status |
| :--- | :--- | :--- | :--- | :--- |
| `INT-01` | **Inbound Lead Webhooks** | Meta Ads, Portals, Website Form, Direct WhatsApp | HMAC / Webhook Secret Header | Mock webhook triggers active locally |
| `INT-02` | **Client CRM REST API** | Lead dedup/sync, project matching, tasks, `outcome_status` | OAuth2 / Bearer Token (n8n Credential) | Mocked in `Code` nodes pending client handover |
| `INT-03` | **WhatsApp Business API (BSP)** | Approved Meta templates, interactive replies, delivery receipts | API Key / Bearer Token (n8n Credential) | Mocked pending BSP & Meta template approval |
| `INT-04` | **Sarvam AI** | `sarvam-105b-conversations`, `bulbul:v4-flash` TTS, `saaras:v2` STT | `api-subscription-key` header (`.env`) | Live voice prototype verified in `voice_studio/` |
| `INT-05` | **Exotel Telephony** | Outbound/inbound voice calls & WebSocket media streaming | Basic Auth (`SID` + `Token`) | Pending virtual number & SIP/applet provisioning |
| `INT-06` | **Calendar Sync** | Site-visit slot validation & coordinator invites | OAuth2 (Google Calendar / CRM Calendar) | Pending calendar owner selection |

## 2. Production Onboarding Checklist

Before replacing any mock stub node with a live HTTP/SDK integration:
1. **Credential Isolation**: Store all keys and tokens exclusively inside n8n's encrypted Credential Store (never inside workflow JSON parameters or `Code` nodes).
2. **Webhook Verification**: Enable HMAC signature or shared-secret header verification on all public HTTPS triggers behind a TLS reverse proxy.
3. **Rate Limits & Retries**: Configure exponential backoff for `429` / `5xx` responses and route terminal failures to `WF-00`.
4. **Timezone Standardization**: Normalize all timestamps and business-hour (`9am–9pm`) retry windows to `Asia/Kolkata` (`IST`).
