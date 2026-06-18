-- ============================================================
-- CONICORN — Supabase / PostgreSQL Schema
-- Run this in Supabase Dashboard → SQL Editor → New query
-- Mirrors the FastAPI SQLAlchemy models. Safe to re-run (IF NOT EXISTS).
-- ============================================================

create extension if not exists "pgcrypto";  -- for gen_random_uuid()

-- ───────────── AGENCY & AUTH ─────────────
create table if not exists agencies (
    id            text primary key default gen_random_uuid()::text,
    name          text not null,
    slug          text unique not null,
    logo_url      text,
    primary_color text not null default '#1F4E8C',
    plan          text not null default 'AGENCY',   -- STARTER | GROWTH | AGENCY
    plan_expires_at      timestamptz,
    billing_status       text not null default 'TRIAL',   -- TRIAL | ACTIVE | PAST_DUE | CANCELED
    webhook_verify_token text not null default gen_random_uuid()::text,
    hourly_rate   double precision not null default 2000,
    created_at    timestamptz not null default now()
);

create table if not exists users (
    id            text primary key default gen_random_uuid()::text,
    agency_id     text not null references agencies(id) on delete cascade,
    email         text unique not null,
    password_hash text not null,
    name          text not null,
    role          text not null default 'OWNER',    -- OWNER | ADMIN | MEMBER | VIEWER
    avatar_url    text,
    created_at    timestamptz not null default now()
);
create index if not exists idx_users_agency on users(agency_id);
create index if not exists idx_users_email on users(email);

-- ───────────── CLIENTS ─────────────
create table if not exists clients (
    id             text primary key default gen_random_uuid()::text,
    agency_id      text not null references agencies(id) on delete cascade,
    name           text not null,
    slug           text not null,
    logo_url       text,
    industry       text,
    website_url    text,
    contact_email  text,
    contact_phone  text,
    portal_token   text unique not null default gen_random_uuid()::text,
    health_score   integer not null default 75,
    health_trend   text not null default 'STABLE',  -- RISING | STABLE | DECLINING
    monthly_budget double precision not null default 500000,
    retainer       double precision not null default 40000,
    color          text not null default '#6F9CEB',
    stage          text not null default 'ONBOARDING',   -- ONBOARDING | ACTIVE | CHURNED
    onboarding_token   text unique not null default gen_random_uuid()::text,
    onboarding_status  text not null default 'PENDING',  -- PENDING | SENT | SUBMITTED | COMPLETE
    details        jsonb not null default '{}'::jsonb,   -- submitted onboarding answers
    notes          text not null default '',
    is_active      boolean not null default true,
    created_at     timestamptz not null default now()
);
create index if not exists idx_clients_agency on clients(agency_id);
create index if not exists idx_clients_portal on clients(portal_token);

create table if not exists brand_voices (
    id              text primary key default gen_random_uuid()::text,
    client_id       text unique not null references clients(id) on delete cascade,
    tone            text not null default 'Friendly, helpful, concise',
    language        text not null default 'Hinglish',
    product_summary text not null default '',
    pricing_info    text not null default '',
    faqs            text not null default '',
    objections      text not null default '',
    shipping_info   text not null default '',
    do_not_say      text not null default '',
    max_discount    integer not null default 10
);

-- ───────────── CHANNEL CONNECTIONS ─────────────
create table if not exists channel_connections (
    id             text primary key default gen_random_uuid()::text,
    client_id      text not null references clients(id) on delete cascade,
    channel        text not null,   -- WHATSAPP | INSTAGRAM | FACEBOOK_MESSENGER | META_ADS | GOOGLE_ADS | SHOPIFY | RAZORPAY | CASHFREE
    status         text not null default 'DISCONNECTED',  -- PENDING | ACTIVE | ERROR | EXPIRED | DISCONNECTED
    display_name   text,
    config         jsonb not null default '{}'::jsonb,    -- store encrypted tokens/keys
    last_synced_at timestamptz
);
create index if not exists idx_conn_client on channel_connections(client_id);

-- ───────────── CAMPAIGNS & METRICS ─────────────
create table if not exists campaigns (
    id           text primary key default gen_random_uuid()::text,
    client_id    text not null references clients(id) on delete cascade,
    platform     text not null,   -- META | GOOGLE | INSTAGRAM
    name         text not null,
    status       text not null default 'ACTIVE',
    objective    text,
    budget_daily double precision not null default 10000,
    spend        double precision not null default 0,
    revenue      double precision not null default 0,
    leads        integer not null default 0,
    created_at   timestamptz not null default now()
);
create index if not exists idx_campaigns_client on campaigns(client_id);

create table if not exists campaign_metrics (
    id          text primary key default gen_random_uuid()::text,
    campaign_id text not null references campaigns(id) on delete cascade,
    date        timestamptz not null default now(),
    spend       double precision not null default 0,
    revenue     double precision not null default 0,
    leads       integer not null default 0,
    impressions integer not null default 0,
    clicks      integer not null default 0
);
create index if not exists idx_metrics_campaign on campaign_metrics(campaign_id);

-- ───────────── LEADS / CONVERSATIONS / MESSAGES ─────────────
create table if not exists leads (
    id              text primary key default gen_random_uuid()::text,
    client_id       text not null references clients(id) on delete cascade,
    name            text not null,
    phone           text,
    email           text,
    source_campaign text,
    intent          text not null default 'MEDIUM',  -- LOW | MEDIUM | HIGH
    status          text not null default 'NEW',
    created_at      timestamptz not null default now()
);
create index if not exists idx_leads_client on leads(client_id);

create table if not exists conversations (
    id                text primary key default gen_random_uuid()::text,
    client_id         text not null references clients(id) on delete cascade,
    lead_id           text not null references leads(id) on delete cascade,
    channel           text not null default 'WHATSAPP',
    status            text not null default 'OPEN',   -- OPEN | HUMAN | CLOSED
    assigned_to_human boolean not null default false,
    sentiment         text not null default 'NEUTRAL',
    last_message_at   timestamptz not null default now(),
    created_at        timestamptz not null default now()
);
create index if not exists idx_conv_client on conversations(client_id);

create table if not exists messages (
    id              text primary key default gen_random_uuid()::text,
    conversation_id text not null references conversations(id) on delete cascade,
    sender          text not null,   -- USER | AI | HUMAN
    body            text not null,
    created_at      timestamptz not null default now()
);
create index if not exists idx_msg_conv on messages(conversation_id);

-- ───────────── RECOVERY ─────────────
create table if not exists recovery_jobs (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    lead_name  text not null,
    product    text not null,
    cart_value double precision not null default 0,
    type       text not null default 'CART',   -- CART | DEAD_LEAD | BROWSE
    status     text not null default 'SENT',    -- QUEUED | SENT | OPENED | REPLIED | CONVERTED | FAILED
    revenue    double precision not null default 0,
    message    text not null default '',
    created_at timestamptz not null default now()
);
create index if not exists idx_recovery_client on recovery_jobs(client_id);

-- ───────────── REPORTS ─────────────
create table if not exists weekly_reports (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    date_range text not null,
    status     text not null default 'DRAFT',   -- DRAFT | SENT
    open_rate  integer not null default 0,
    content    jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
create index if not exists idx_reports_client on weekly_reports(client_id);

-- ───────────── ALERTS ─────────────
create table if not exists alerts (
    id            text primary key default gen_random_uuid()::text,
    client_id     text not null references clients(id) on delete cascade,
    severity      text not null default 'MEDIUM',  -- CRITICAL | HIGH | MEDIUM
    type          text not null,
    description   text not null,
    campaign_name text,
    resolved      boolean not null default false,
    created_at    timestamptz not null default now()
);
create index if not exists idx_alerts_client on alerts(client_id);

create table if not exists alert_rules (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    name       text not null default '',
    type       text not null,
    scope      text not null default 'All campaigns',
    threshold  text not null,
    notify_via text not null default 'Email',
    config     jsonb not null default '{}'::jsonb,
    enabled    boolean not null default false
);
create index if not exists idx_rules_client on alert_rules(client_id);

-- ───────────── LIVE EVENTS ─────────────
create table if not exists live_events (
    id          text primary key default gen_random_uuid()::text,
    client_id   text not null references clients(id) on delete cascade,
    type        text not null,
    description text not null,
    revenue     double precision,
    created_at  timestamptz not null default now()
);
create index if not exists idx_events_client on live_events(client_id);

-- ───────────── CREATIVE / A/B ─────────────
create table if not exists ab_tests (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    name       text not null,
    status     text not null default 'RUNNING',
    variant_a  jsonb not null default '{}'::jsonb,
    variant_b  jsonb not null default '{}'::jsonb,
    winner     text,
    created_at timestamptz not null default now()
);
create index if not exists idx_ab_client on ab_tests(client_id);

create table if not exists creative_briefs (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    objective  text not null,
    angle      text not null default '',
    status     text not null default 'DRAFT',
    content    text not null default '',
    created_at timestamptz not null default now()
);
create index if not exists idx_briefs_client on creative_briefs(client_id);

-- ───────────── AGENCY P&L ─────────────
create table if not exists time_logs (
    id        text primary key default gen_random_uuid()::text,
    client_id text not null references clients(id) on delete cascade,
    user_id   text not null references users(id) on delete cascade,
    date      timestamptz not null default now(),
    hours     double precision not null default 0,
    category  text not null default 'Optimization',
    notes     text not null default ''
);
create index if not exists idx_timelogs_client on time_logs(client_id);

create table if not exists invoices (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    period     text not null,
    retainer   double precision not null default 0,
    perf_bonus double precision not null default 0,
    total      double precision not null default 0,
    status     text not null default 'DRAFT',
    created_at timestamptz not null default now()
);
create index if not exists idx_invoices_client on invoices(client_id);

-- ───────────── ONBOARDING ─────────────
create table if not exists onboarding_templates (
    id              text primary key default gen_random_uuid()::text,
    agency_id       text unique not null references agencies(id) on delete cascade,
    welcome_message text not null default '',
    fields          jsonb not null default '[]'::jsonb,   -- [{id,label,type,section,required,maps_to,placeholder}]
    updated_at      timestamptz not null default now()
);

create table if not exists onboarding_logs (
    id         text primary key default gen_random_uuid()::text,
    client_id  text not null references clients(id) on delete cascade,
    channel    text not null,   -- EMAIL | WHATSAPP
    recipient  text not null default '',
    status     text not null default 'SENT',
    created_at timestamptz not null default now()
);
create index if not exists idx_onb_logs_client on onboarding_logs(client_id);

-- ============================================================
-- END OF SCHEMA
-- ============================================================
