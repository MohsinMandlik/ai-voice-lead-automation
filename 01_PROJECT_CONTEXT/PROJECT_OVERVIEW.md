# Project Overview — Real Estate Lead-to-Site-Visit Automation

## 1. Objective

Automate the end-to-end **Lead-to-Site-Visit** pipeline for **Vayu Infra** (plotted real-estate development) using **self-hosted n8n** for deterministic workflow orchestration and **Sarvam AI + Exotel** for multilingual voice qualification.

## 2. Scope & Boundaries

- **Entry Channels**: Walk-in / Referral, Meta (Facebook / Instagram) Ads, Property Portals, Direct WhatsApp Inbound, and Website Enquiry Forms.
- **Core Pipeline**: Lead normalization, phone deduplication against CRM, instant WhatsApp welcome, multilingual AI voice qualification (`en-IN`, `kn-IN`, `hi-IN`, `te-IN`, `ta-IN`), 2-axis lead scoring (`Intent` x `Visit-Readiness`), nurture sequences, site-visit scheduling, pre-visit reminders, and no-show recovery.
- **Exit Boundary**: Automation stops at confirmed Sales Manager handoff for commercial negotiation and closing. Pricing, discounts, and custom payment plans remain strictly human-owned.

## 3. Architecture Stack

| Layer | Technology | Status |
| :--- | :--- | :--- |
| **Orchestration** | Self-hosted n8n (Docker) | Phase 1 modular workflows (`WF-00`–`WF-06`) built & tested with mock payloads |
| **Voice AI** | Sarvam AI (`sarvam-105b-conversations`, `bulbul:v4-flash`, `saaras:v2`) | Working prototype in `voice_studio/` |
| **Telephony** | Exotel (SIP / WebSocket voicebot routing) | Phase 2 integration pending account provisioning |
| **System of Record** | Existing Client CRM (REST webhooks / API) | Phase 2 integration pending endpoint & field-mapping handover |
| **Messaging** | WhatsApp Business API (BSP) | Phase 2 integration pending Meta template approval |
