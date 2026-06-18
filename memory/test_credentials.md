# Test Credentials

## App login (seeded)
- Owner:      demo@conicorn.app / conicorn123
- Admin:      strategist@conicorn.app / conicorn123

## Public client portal (no login)
- URL pattern: /portal/{portal_token}
- Get a token from GET /api/clients (field `portal_token`) or the "Portal link" button on Reports page.

## Database (LIVE — Supabase)
- Connected to user's Supabase project `mtomlshcsdqceansdsew` (Postgres 17.6, ap-southeast-1 session pooler).
- DATABASE_URL in /app/backend/.env uses the pooler host on port 5432 with asyncpg (statement_cache_size=0 for pgbouncer safety).
- Tables auto-created by SQLAlchemy on startup; also seeded with demo data.
- Re-seed (DROPS + recreates all tables): `cd /app/backend && /root/.venv/bin/python seed.py`

## AI
- Claude Sonnet 4.6 via EMERGENT_LLM_KEY (in /app/backend/.env)
