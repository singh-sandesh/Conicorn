# Conicorn — Full System Blueprint

> Honest, code-level explanation of **every feature**: what it does, how data flows, which file/endpoint runs it, and **what is REAL vs MOCKED**. Use this to audit what's right and what still needs wiring.

Legend for each feature:
- 🟢 **REAL** — fully implemented logic, works end-to-end on real data.
- 🟡 **PARTIAL** — logic is real but runs on seeded data, or one part is simulated.
- 🔴 **MOCKED** — placeholder/simulated; no real external call happens yet.

---

## 0. Architecture at a glance

```
React SPA (CRA)  ──HTTPS /api──►  FastAPI (Uvicorn)  ──asyncpg──►  Supabase Postgres
  /app/frontend                     /app/backend                    (your project)
                                        │
                                        └── Claude Sonnet 4.6 (emergentintegrations + Emergent Universal Key)
```

- **Frontend**: `/app/frontend/src` — React + react-router + Tailwind. Talks only to `REACT_APP_BACKEND_URL` + `/api`.
- **Backend**: `/app/backend/server.py` (all routes), `models.py` (tables), `database.py` (DB engine), `auth.py` (JWT), `ai.py` (Claude), `seed.py` (demo data), `onboarding_defaults.py` (default form).
- **DB**: Supabase Postgres (live). Tables auto-created on startup; full DDL in `/app/supabase/schema.sql`.
- **AI**: every AI feature calls `ai.ask(system_prompt, user_prompt, session_id)` → Claude `claude-sonnet-4-6`. **This is REAL** (real model calls, billed to the Emergent Universal Key).

---

## 1. Multi-tenancy (who can see what) — 🟢 REAL

Hierarchy:
```
Agency (the tenant / your marketing agency)
 ├─ Users  (team members, each belongs to exactly ONE agency)
 └─ Clients (the brands you run ads for)
      ├─ Campaigns → CampaignMetrics
      ├─ Leads → Conversations → Messages
      ├─ RecoveryJobs, WeeklyReports, Alerts, AlertRules
      ├─ ChannelConnections (per-client Meta/IG/Shopify/Razorpay creds)
      ├─ BrandVoice (per-client AI personality)
      └─ TimeLogs / Invoices (agency P&L)
```

- Every signup (`POST /api/auth/register`) creates a **new isolated Agency**.
- Every query filters by `user.agency_id`. By-ID endpoints call `assert_owns(db, user, client_id)` which 404s if the resource isn't in your agency. **Verified**: Agency B cannot read Agency A's data.
- File: `server.py` → `agency_clients()`, `resolve_client()`, `assert_owns()`.

---

## 2. Authentication — 🟢 REAL

- `POST /api/auth/register` → creates Agency + Owner user, returns JWT.
- `POST /api/auth/login` → verifies bcrypt password, returns JWT (`auth.py`).
- `GET /api/auth/me` → returns current user + agency.
- Token stored in `localStorage.conicorn_token`; axios attaches `Authorization: Bearer` on every request (`frontend/src/lib/api.js`).
- Passwords hashed with bcrypt (`passlib`). JWT signed with `JWT_SECRET` (HS256), 30-day expiry.

---

## 3. Command Center / Live Feed (`/app/dashboard`) — 🟡 PARTIAL

**What it shows:** today's spend / revenue / ROAS / leads (count-up cards), a real-time **Live Feed**, a "This Week" panel, top campaigns, and an anomaly banner.

**How the numbers are computed:** `GET /api/dashboard/summary?clientId=` sums the client's `campaigns` (spend/revenue/leads), computes ROAS, counts recoveries/conversations. **Computation is REAL; the underlying campaign data is SEEDED** (not synced from Meta/Google yet).

**Live Feed (SSE):** `GET /api/events/live-feed` is a Server-Sent-Events stream:
1. First replays the last 15 `live_events` rows from the DB (REAL events — e.g., a sale, an onboarding completion, a webhook hit).
2. Then **synthesizes a random event every 3–7 seconds** (ad click, WhatsApp msg, sale, recovery…) so the feed feels alive. 🔴 These synthesized ones are fake.
- Frontend opens an `EventSource` (`Dashboard.js` → `LiveFeed`).
- ⚠️ Because SSE never closes, browser "networkidle" waits hang — this is expected, not a bug.

**Anomaly banner:** appears if the client has unresolved `alerts` rows (seeded). Clicking → Alerts page.

---

## 4. ROAS Dashboard (`/app/roas`) — 🟡 PARTIAL

- `GET /api/roas?clientId=` returns every campaign with spend, revenue, ROAS, leads, CPL, and a 7-day ROAS **sparkline** built from `campaign_metrics`.
- **Recommendations**: campaigns with ROAS > 3 → "Scale"; ROAS < 1 → "Kill". (Simple rule in `server.py`, REAL logic.)
- Color coding: green > 3x, amber 1–3x, red < 1x.
- Tabs (Ad Set / Creative / Attribution) are placeholders — they show the same campaign data with a note. 🔴
- Data is SEEDED (5 campaigns/client). The ROAS math is REAL.

**"Multiple campaigns to test which performs best"**: each client already has multiple campaigns. The drawer **Campaigns tab** (client detail) sorts them by ROAS and flags the top one 🏆. A/B tests live in Creative Lab (§7).

---

## 5. Sales feature = AI Conversation Engine (`/app/conversations`) — 🟡 PARTIAL

This is the "Conicorn sells" engine. It answers leads in the brand's voice and pushes for the sale.

**Data:** `leads` → `conversations` → `messages` (sender = USER / AI / HUMAN).

**Flow when a customer message comes in:**
1. UI shows the thread (`GET /api/conversations/{id}`).
2. You (or, in production, an inbound WhatsApp/IG webhook) send a customer message → `POST /api/conversations/{id}/reply` with `{body}`.
3. Backend saves the USER message, then builds a **system prompt** from that client's `BrandVoice` (tone, language, product summary, pricing, FAQs, max discount) + the last 10 messages.
4. Calls **Claude** (`ai.ask`) → generates a 2–3 sentence sales reply that ends with a question. 🟢 REAL AI.
5. Saves the AI reply, updates `last_message_at`, returns it.

**Human takeover:** `POST /api/conversations/{id}/takeover` toggles `assigned_to_human` (AI stops auto-replying for that thread). 🟢 REAL.

**What's real vs not:**
- 🟢 The AI reply generation (Claude, brand-voice-aware) is fully real — test it in the UI by typing as the customer.
- 🔴 There is **no live inbound channel** yet. Right now you simulate the customer by typing. In production, the WhatsApp/Instagram webhook (§9) would call `/reply` automatically when a real customer messages. That wiring is not done (integrations mocked).

---

## 6. Recovery feature (`/app/recoveries`) — 🔴 MOCKED (display + AI-style copy only)

**What it shows:** abandoned-cart / dead-lead / browse-abandon recovery jobs with status (Sent/Opened/Replied/Converted/Queued/Failed), cart value, recovered revenue, and the recovery message. Stats: send count, recovery rate, revenue recovered, avg response time.

**How it works today:**
- `GET /api/recoveries?clientId=` reads `recovery_jobs` rows and computes the stats. 🟢 The stats math is real.
- The jobs themselves (including the recovery message text and statuses) are **SEEDED**, not generated by a live engine. 🔴
- There is **no background worker** that (a) detects a real abandoned cart from Shopify, (b) writes a personalized message, and (c) sends it on WhatsApp after 60s.

**What "fully real" would need (backlog):**
1. Shopify `checkouts/create` + `carts/update` webhook → create a `recovery_job`.
2. A queue/worker (e.g., Celery/APScheduler) that waits N minutes, asks Claude to write the nudge using BrandVoice, and sends via the WhatsApp Cloud API.
3. Inbound reply + order webhook to mark `CONVERTED` and attribute recovered revenue.
Currently steps 1–3 are simulated by seed data.

---

## 7. Creative Lab (`/app/creative`) — 🟡 PARTIAL

- **Intelligence / Fatigue / A-B tabs**: seeded insights, creative fatigue cards, and A/B tests (`ab_tests`). 🔴 seeded.
- **Generate Brief**: `POST /api/creative/brief` → Claude writes a real creative brief (hooks, angle, format, CTA) for the chosen objective. 🟢 REAL AI.

---

## 8. Reports (`/app/reports`) — 🟡 PARTIAL

- `GET /api/reports?clientId=` lists `weekly_reports` (seeded history with open rates).
- **Generate with AI**: `POST /api/reports/generate?clientId=` pulls the client's real campaign aggregates and asks **Claude** to produce a markdown strategy report (Exec summary / What worked / Kill / Scale / Angles / Next week). 🟢 REAL AI on real (seeded) numbers.
- "Send now" and email delivery are 🔴 MOCKED (toast only).
- "Portal link" copies the public portal URL (§14).

---

## 9. Automated Onboarding Pipeline — 🟡 PARTIAL (logic real, sending mocked)

This is the "add a client → everything auto-fires" flow.

**Step A — Build the form once** (`/app/onboarding`):
- `GET/PUT /api/onboarding/template` stores one `onboarding_templates` row **per agency**: a `welcome_message` + a list of `fields`. Each field has `{id, label, type, section, required, maps_to}`.
- `maps_to` is the magic: it tells the system where an answer should land — e.g. `brand_voice.product_summary`, `channel.META_ADS`, `client.contact_email`.
- 🟢 REAL, fully editable.

**Step B — Add a client** (`POST /api/clients`):
1. Creates the `Client` with `stage = ONBOARDING`, `onboarding_status = PENDING`, a unique `onboarding_token`, plus 7 empty `ChannelConnection` rows + a `BrandVoice`.
2. Calls `fire_onboarding()`:
   - Writes an `onboarding_logs` row for **EMAIL** (to `contact_email`) and one for **WHATSAPP** (to `contact_phone`).
   - Writes a `live_events` row ("Onboarding form sent…").
   - Sets `onboarding_status = SENT`.
   - Returns the shareable link `…/onboard/{onboarding_token}`.
- 🟢 The pipeline state machine + logging is REAL. 🔴 The actual email/WhatsApp **send is mocked** — it only writes the log rows; no SendGrid/WhatsApp call happens. The link is real and shareable.

**Step C — Client fills the public form** (`/onboard/{token}`, no login):
- `GET /api/onboard/{token}` returns agency branding + template fields + any existing answers.
- `POST /api/onboard/{token}` saves answers into `client.details`, then **maps each answer** by its `maps_to`:
  - `client.*` → updates the client profile field (industry, website, email, phone…).
  - `brand_voice.*` → updates that client's BrandVoice (so the Sales AI instantly knows their products/pricing/tone).
  - `channel.X` → marks that ChannelConnection ACTIVE and stores the value (e.g., their Meta Ad Account ID).
  - Sets `onboarding_status = SUBMITTED`, writes a "completed onboarding" live event.
- 🟢 REAL — verified: submitting auto-activated the Meta channel and populated Brand Voice.

**Step D — Agency reviews** (Clients drawer):
- Everything the client submitted appears under the client; you can **edit anything** if wrong, move stages (Onboarding → Active → Churned), and **resend** the form (`POST /api/clients/{id}/resend-onboarding`).

> ⚠️ Gap to fix for production: real email/WhatsApp delivery, and an automatic reminder if `onboarding_status` stays `SENT` for X days.

---

## 10. Webhooks — exact routing (who, where, how) — 🟡 PARTIAL

There are **two different webhook models**, because real platforms work differently. This is the part you asked to be precise about.

### 10a. Meta family (Meta Ads, Instagram, Messenger, WhatsApp) — ONE agency-level webhook
- **Where it lives:** Agency Settings → Webhooks.
- **URL:** `…/api/webhooks/meta/{agency.webhook_verify_token}` (one per agency, NOT per client).
- **Why:** Meta sends ALL events for ALL of an app's connected pages/accounts to a **single** app-level callback URL. You then figure out which client it belongs to by the **account/page ID inside the payload**.
- **Verify:** `GET /api/webhooks/meta/{token}` (Meta's subscription verification handshake).
- **Receive:** `POST /api/webhooks/meta/{token}`:
  1. Finds the **agency** by matching `webhook_verify_token`.
  2. **Intended routing:** read the account/page ID from the payload → find the `ChannelConnection` whose stored account ID matches → that gives the client.
  3. 🔴 **Current reality:** the mock does NOT parse a payload; it just attaches the event to the agency's **first client** and writes a live event. The per-account-ID routing is described and structurally ready (each client stores its Meta Ad Account ID via onboarding/Channels) but **not yet implemented**.
- **So today:** a Meta webhook hit lands on the agency, then (mock) the first client. To make it correct you'd add payload parsing: `entry[].id` → lookup `ChannelConnection.config` → client.

### 10b. Shopify & Razorpay — per-client webhook
- **Where it lives:** Client drawer → Channels tab (each client shows its own URL).
- **URL:** `…/api/webhooks/{channel}/{client.portal_token}` (unique per client, because each client has their own store/payment account).
- **Receive:** `POST /api/webhooks/{channel}/{token}`:
  1. Finds the **client** by `portal_token`.
  2. Writes a `live_events` row for that exact client.
  - 🟢 Routing-to-correct-client is REAL (the token in the URL *is* the client). 🔴 Payload parsing (turn a Shopify `checkout` into a recovery job, or a Razorpay `payment.captured` into revenue) is **not implemented** — it just logs the hit.

### 10c. Google Ads — none
- No webhook (Google Ads is API-polled, not webhook-pushed). Shown as "no webhook needed".

**Summary table:**

| Channel | Webhook scope | URL contains | Routes to client by | Status |
|---|---|---|---|---|
| Meta Ads / IG / Messenger / WhatsApp | Agency (one) | `agency.webhook_verify_token` | account/page ID in payload | 🔴 routing mocked (first client) |
| Shopify | Per-client | `client.portal_token` | the token = the client | 🟡 routes right, no payload parse |
| Razorpay | Per-client | `client.portal_token` | the token = the client | 🟡 routes right, no payload parse |
| Google Ads | none | — | — | n/a (polled) |

---

## 11. Alerts (`/app/alerts`) — 🟡 PARTIAL

- **Active Anomalies**: unresolved `alerts` rows (SEEDED examples like "CTR dropped 78%"). Dismiss = `POST /api/alerts/{id}/resolve`. 🟢 dismiss is real; the anomalies themselves are seeded.
- **Custom Alert Rules** (the builder): `GET /api/alert-types` returns 8 types (ROAS drop, Budget pacing, CPM spike, CTR drop, Spend spike, Daily spend cap, No conversions in X hrs, Custom). CRUD via `POST/PUT/DELETE /api/alert-rules` + `/toggle`. 🟢 REAL CRUD.
- **Nothing is active by default** — seeded rules are `enabled = false`.
- 🔴 **Gap:** there is **no evaluation engine** that actually checks live metrics against your rules and fires an alert. Rules are stored faithfully; a scheduled worker to evaluate them + send the notification (email/WhatsApp) is backlog.

---

## 12. Clients & Pipeline (`/app/clients`) — 🟢 REAL (on seeded/created data)

- 3-column board: **Onboarding → Active → Churned** (`client.stage`).
- **Add Client** → §9 pipeline.
- **Client drawer** with tabs:
  - **Overview**: onboarding status + link + resend + send log, editable details, submitted answers.
  - **Channels**: per-client integration cards (connect/disconnect, enter that client's own creds) + correct webhook display (§10).
  - **Brand Voice**: per-client AI personality + live AI test (§16).
  - **Campaigns**: the client's campaigns sorted by ROAS, top one 🏆.
- Edit/stage-move/resend all 🟢 REAL.

---

## 13. Agency P&L (`/app/pnl`) — 🟡 PARTIAL

- `GET /api/pnl` computes, per client: total billed (retainer + perf bonus from `invoices`), hours logged (`time_logs`), effective rate, margin (billed − hours×agency.hourly_rate), health. 🟢 Math is real.
- Underlying `time_logs` / `invoices` are SEEDED. 🔴

---

## 14. Public Client Portal (`/portal/{portal_token}`) — 🟢 REAL (read-only)

- `GET /api/portal/{token}` (no auth) returns white-labeled metrics, campaigns, and the latest report for that client.
- Used to share live performance with the brand. Branding uses the agency color + client color.

---

## 15. Settings → these are AGENCY-level (owner/admin)

### 15a. Profile — 🟡 PARTIAL
- `GET/PUT /api/agency`: edit agency **name** and **portal brand color** (used on client portals + onboarding form). 🟢 saved.
- "Your name / email" fields are display-only (disabled) — user-profile editing not wired. 🔴

### 15b. Team & Roles — 🟢 REAL (invite delivery mocked)
- `GET /api/team` lists members.
- `POST /api/team/invite` creates a real user in your agency with a role, returns a **temp password** shown on screen (🔴 no invite email is sent — you copy/share the password).
- `PUT /api/team/{id}/role` change role; `DELETE /api/team/{id}` remove. **Owner is protected** (can't be demoted/removed). Seat limit enforced against the plan.
- Roles: OWNER, ADMIN (manage clients + team), MEMBER (manage clients), VIEWER (read-only). ⚠️ Role **permissions are enforced only on team/agency/billing endpoints** right now; per-role restrictions on other actions (e.g., VIEWER blocked from editing a client) are **not yet enforced** backend-wide. 🔴 partial.

### 15c. Billing — 🔴 MOCKED payments (state real)
- `GET /api/billing` returns 3 plans (Starter ₹2,999 / Growth ₹7,999 / Agency ₹19,999) with client + seat limits, current plan, status, expiry.
- `POST /api/billing/change-plan` sets the plan, status=ACTIVE, expiry = now + 30 days. 🟢 state changes are real.
- 🔴 No real Razorpay/Stripe charge happens. Seat limits ARE enforced on invite; **client-count limits are shown but not enforced** on Add Client yet.

### 15d. Webhooks — see §10a.

---

## 16. Brand Voice + AI Test (per client, in Client drawer) — 🟢 REAL
- `GET/PUT /api/brand-voice?clientId=` stores tone, language, product summary, pricing, FAQs, objections, shipping, do-not-say, max discount.
- This is the knowledge base the **Sales AI** (§5) and onboarding mapping (§9) use.
- **Test the AI**: `POST /api/ai/test` sends your message to Claude using that client's brand voice and returns the reply live. 🟢 REAL.

---

## 17. What's REAL vs MOCKED — master table

| Area | Status | Note |
|---|---|---|
| Auth, multi-tenant isolation | 🟢 | Verified cross-agency 404 |
| AI conversation replies (Sales) | 🟢 | Real Claude; no live inbound channel |
| AI reports / briefs / brand-voice test | 🟢 | Real Claude |
| Onboarding pipeline state + mapping | 🟢 | Email/WhatsApp send is mocked |
| Public onboarding form | 🟢 | Answers auto-map to client/voice/channels |
| Team CRUD + roles | 🟢 | Invite email mocked; role perms partial |
| Billing plan state | 🟡 | Payments mocked; client-limit not enforced |
| Clients/pipeline/drawer | 🟢 | On seeded/created data |
| ROAS / Dashboard / P&L math | 🟢 | On SEEDED campaign/finance data |
| Live feed | 🟡 | Real DB events + synthesized fake ones |
| Recovery engine | 🔴 | Seeded jobs only; no detect→send worker |
| Alert evaluation engine | 🔴 | Rules stored; nothing evaluates/fires them |
| Webhook payload handling | 🔴 | Hits are logged; no parse/route-by-account-id |
| Channel integrations (Meta/Google/Shopify/Razorpay/WhatsApp) | 🔴 | Credentials stored; no real API calls/OAuth |
| Email/WhatsApp/SMS sending | 🔴 | All sends are logged, not delivered |

---

## 18. The biggest gaps to make it "fully real" (priority order)

1. **Channel OAuth + sync** — connect Meta/Google/Shopify for real; replace seeded campaigns/metrics with synced data.
2. **Webhook payload handlers** — parse Meta payload → route by account ID to the right client; parse Shopify checkout → create recovery job; parse Razorpay payment → revenue.
3. **Background workers** — (a) recovery: detect cart → wait → Claude message → WhatsApp send; (b) alert engine: evaluate rules on a schedule → notify; (c) onboarding reminders.
4. **Real delivery** — SendGrid/Resend for email, WhatsApp Cloud API for WhatsApp.
5. **Billing** — real Razorpay/Stripe + enforce plan client/seat limits everywhere.
6. **Role permission enforcement** across all write endpoints (VIEWER read-only, etc.).

---

## 19. File map (where to look)

| Concern | File |
|---|---|
| All API routes | `/app/backend/server.py` |
| DB tables | `/app/backend/models.py` |
| Claude wrapper | `/app/backend/ai.py` |
| Demo data | `/app/backend/seed.py` |
| Default onboarding form | `/app/backend/onboarding_defaults.py` |
| Supabase DDL | `/app/supabase/schema.sql` |
| Sales/Conversations UI | `/app/frontend/src/pages/Conversations.js` |
| Recovery UI | `/app/frontend/src/pages/Recoveries.js` |
| Onboarding builder | `/app/frontend/src/pages/Onboarding.js` |
| Public form | `/app/frontend/src/pages/Onboard.js` |
| Clients pipeline + drawer | `/app/frontend/src/pages/Clients.js` |
| Per-client channels/voice/campaigns | `/app/frontend/src/components/ClientSetup.js` |
| Agency settings (Profile/Team/Billing/Webhooks) | `/app/frontend/src/pages/Settings.js` |
| Alerts builder | `/app/frontend/src/pages/Alerts.js` |
| Live feed / dashboard | `/app/frontend/src/pages/Dashboard.js` |
