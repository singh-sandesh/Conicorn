# Conicorn — Product Requirements & Build Log

## Original problem statement
Build "Conicorn" per CONICORN_BUILD_PLAN_v1.2.md — an AI revenue engine for performance marketing agencies (ROAS attribution, AI conversation engine, cart/dead-lead recovery, weekly reports, creative intelligence, budget alerts, agency P&L). Deliver Supabase SQL schema files. GitHub connected for code push.

## User choices (locked)
- Stack: React (CRA) + FastAPI (Python) + Supabase/PostgreSQL (instead of plan's Next.js/Express/Prisma).
- Scope v1: BOTH core dashboard app + cinematic marketing landing page.
- Integrations: ALL MOCKED with a Settings UI to wire real keys later (Meta, Google, WhatsApp, IG, Messenger, Shopify, Razorpay).
- AI: Claude Sonnet 4.6 via Emergent Universal LLM key (Groq/own key pluggable later).
- DB: building on LOCAL Postgres now; switch DATABASE_URL to Supabase when user provides pooler password. SQL delivered at /app/supabase/schema.sql.

## Design system
"Admiralty" — deep navy/black/white, fonts Syne + Inter + JetBrains Mono. Profit Pulse, floating elements, ambient glow, scroll reveals. Implemented in /app/frontend/src/index.css.

## Architecture
- Backend: /app/backend (FastAPI + SQLAlchemy async + asyncpg). server.py (all routes), models.py, database.py, auth.py (JWT+bcrypt), ai.py (emergentintegrations Claude), seed.py.
- Frontend: /app/frontend (CRA). Pages: Landing, Login, Register, AppLayout(sidebar), Dashboard(SSE live feed), Roas, Conversations(AI chat), Recoveries, Reports(AI), Creative(AI briefs), Alerts, Clients, Pnl, Settings(integrations+brand voice+AI test), Portal(public).
- DB: local Postgres `conicorn`. Supabase schema at /app/supabase/schema.sql.

## What's been implemented (2026-06-18)
- Full auth (register/login/me), multi-tenant agency→clients model.
- Seeded demo: agency "Northstar Performance", 5 clients, campaigns+metrics, leads, conversations, recoveries, reports, alerts, ab tests, briefs, time logs, invoices, live events.
- Command Center with real-time SSE live feed + count-up metrics + anomaly banner.
- ROAS dashboard (sparklines, recommendations), Conversations (live Claude AI replies + human takeover), Recoveries, Reports (AI weekly report generation), Creative Lab (AI brief generation), Alerts, Clients (CRUD), Agency P&L, Settings (mock integrations connect/disconnect, brand voice editor, live AI test).
- Public white-label client portal at /portal/:token.
- Cinematic marketing landing page at /.

## Backlog / Next action items
- ~~P0: Switch DATABASE_URL to user's Supabase~~ ✅ DONE — app is live on Supabase.
- P1: Wire real integrations (Meta/Google/WhatsApp/Shopify OAuth) replacing mocks.
- P1: BullMQ-equivalent background workers (sync, pacing, dead-lead, weekly report cron).
- P2: Ad Set/Creative/Attribution sub-tabs deep data; Sankey attribution; PDF report export; Razorpay billing & plan limits; team invites.
an limits; team invites.

## Iteration 2 (2026-06-18) — Pipeline, Onboarding automation, Custom Alerts
- Client PIPELINE board (Onboarding → Active → Churned) replacing flat grid; editable client detail drawer (inline edit, stage mover, channels + per-client webhook URLs, onboarding status + resend, submitted-answers view).
- Richer Add-Client flow: captures full details, creates client in ONBOARDING, auto-fires onboarding automation (mocked email + WhatsApp send, logged), returns shareable onboarding link.
- Onboarding TEMPLATE builder (Settings → Onboarding): agency builds the form once (add/remove/edit questions, sections, required, field→target mapping). Used for every new client.
- PUBLIC onboarding form at /onboard/{token} (no auth): agency-branded, sections, submit → answers auto-map to client profile / Brand Voice / Channels (auto-activates channels), status → SUBMITTED. Editable afterwards in client drawer.
- Per-client WEBHOOK URLs for every channel (Meta/IG/Messenger/Google/Shopify/WhatsApp/Razorpay); mock receiver endpoints GET/POST /api/webhooks/{channel}/{token}.
- Custom ALERTS builder: 8 alert types, comparator+value+unit, multi-channel notify, quiet hours, enable toggle. NOTHING active by default (seeded rules disabled). Create/edit/delete(+confirm)/toggle.
- Tenant isolation hardened: assert_owns guard on all by-ID endpoints (verified cross-agency 404).
- New tables: onboarding_templates, onboarding_logs. Client gained stage/onboarding_token/onboarding_status/details/notes. AlertRule gained name/config, enabled default False. schema.sql NOT yet regenerated for these — see backlog.

## Backlog update
- P1: Regenerate /app/supabase/schema.sql to include new columns/tables (onboarding_templates, onboarding_logs, clients.stage/onboarding_*/details/notes, alert_rules.name/config). Currently live tables auto-created by SQLAlchemy; the hand-written schema.sql is behind.
- P2: drag-reorder onboarding questions; select/options field type; onboarding reminders automation; real webhook signature verification.

## Iteration 3 (2026-06-18) — Agency vs Client scope split + Agency management
- Settings is now AGENCY-level only: Profile (agency name + portal brand color), Team (invite members w/ roles OWNER/ADMIN/MEMBER/VIEWER + temp password, change role, remove; owner protected), Billing (Starter/Growth/Agency plans w/ price+client+seat limits, status, expiry, switch plan → +30d; mocked payments), Webhooks (single agency-level Meta App callback URL + verify token).
- Onboarding moved to its OWN sidebar page (/app/onboarding) — the reusable form builder.
- Channels + Brand Voice MOVED into the client drawer (per-client) via internal tabs: Overview / Channels / Brand Voice / Campaigns. Each client enters their OWN Meta/IG/Shopify/Razorpay credentials.
- Webhook model corrected: Meta/IG/Messenger/WhatsApp = ONE agency Meta-app webhook (routes to client by account id, webhook_type=agency_meta); Shopify/Razorpay = per-client URL (per store/account, webhook_type=per_client); Google = none.
- Client drawer Campaigns tab: lists client's multiple campaigns sorted by ROAS, top performer highlighted 🏆.
- Backend: GET/PUT /api/agency, /api/team CRUD + invite, /api/billing + change-plan, agency-level /api/webhooks/meta/{token}; GET /api/clients/{id} returns channels w/ webhook_type + campaign_list. Agency model: plan_expires_at, billing_status, webhook_verify_token. PLANS config (Starter ₹2999/3clients/2seats, Growth ₹7999/10/5, Agency ₹19999/30/15).
- Tested (iteration_3.json): 100% pass, 0 blocking bugs. Polish applied: invite success title, channel required-field validation, onboarding field key=id.
- NOTE: schema.sql needs agencies.plan_expires_at/billing_status/webhook_verify_token added (live tables auto-created; hand DDL behind — see backlog).
