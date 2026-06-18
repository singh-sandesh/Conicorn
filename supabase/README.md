# Supabase Setup for Conicorn

## 1. Create the schema
1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the full contents of `schema.sql` and click **Run**.
   This creates all tables (agencies, users, clients, campaigns, leads, conversations, recovery_jobs, weekly_reports, alerts, live_events, ab_tests, creative_briefs, time_logs, invoices, etc.).

## 2. Point the app at Supabase
Edit `/app/backend/.env` and replace `DATABASE_URL` with your **pooler** connection string,
converted to the asyncpg driver:

```
DATABASE_URL=postgresql+asyncpg://postgres.<project-ref>:<PASSWORD>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres
```

Notes:
- Keep the `postgresql+asyncpg://` prefix (SQLAlchemy async driver).
- Use the **Session/Shared Pooler** host (IPv4) — the direct `db.<ref>.supabase.co` host is IPv6-only and unreachable from this environment.
- After editing: `sudo supervisorctl restart backend`

## 3. Seed demo data into Supabase (optional)
```
cd /app/backend && /root/.venv/bin/python seed.py
```
(This DROPS and recreates all tables, then inserts demo data. Skip if you only want the empty schema.)

## Files
- `schema.sql` — full DDL, safe to re-run (IF NOT EXISTS).
