"""Conicorn backend API tests - covers auth, dashboard, ROAS, conversations (with AI),
recoveries, reports (AI), creative briefs (AI), alerts, P&L, integrations, brand voice, portal."""
import os
import json
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or (
    open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split("\n")[0].strip()
)
API = f"{BASE_URL}/api"

DEMO_EMAIL = "demo@conicorn.app"
DEMO_PASS = "conicorn123"


# ---------- fixtures ----------
@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def token(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASS})
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def auth(session, token):
    session.headers.update({"Authorization": f"Bearer {token}"})
    return session


@pytest.fixture(scope="session")
def clients(auth):
    r = auth.get(f"{API}/clients")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 1
    return data


# ---------- health ----------
def test_health(session):
    r = session.get(f"{API}/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# ---------- auth ----------
def test_login_success(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASS})
    assert r.status_code == 200
    d = r.json()
    assert "token" in d and d["user"]["email"] == DEMO_EMAIL
    assert d["user"]["agency"]["name"]


def test_login_invalid(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrong"})
    assert r.status_code == 401


def test_auth_me(auth):
    r = auth.get(f"{API}/auth/me")
    assert r.status_code == 200
    assert r.json()["email"] == DEMO_EMAIL


def test_register_new_agency(session):
    suffix = str(int(time.time()))
    payload = {
        "name": "Test User",
        "email": f"test_{suffix}@example.com",
        "password": "testpass123",
        "agency_name": f"TEST_Agency_{suffix}",
    }
    r = session.post(f"{API}/auth/register", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert "token" in d and d["user"]["email"] == payload["email"]


# ---------- clients ----------
def test_list_clients(clients):
    assert len(clients) >= 5, f"expected at least 5 seeded clients, got {len(clients)}"
    for c in clients:
        assert "id" in c and "name" in c and "portal_token" in c
        assert "_id" not in c


def test_create_client(auth):
    suffix = str(int(time.time()))
    payload = {"name": f"TEST_Client_{suffix}", "industry": "Beauty",
               "monthly_budget": 100000, "retainer": 20000,
               "contact_email": "x@y.com", "website_url": "https://x.com"}
    r = auth.post(f"{API}/clients", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["name"] == payload["name"] and "id" in d
    # verify via list
    r2 = auth.get(f"{API}/clients")
    assert any(c["id"] == d["id"] for c in r2.json())


# ---------- dashboard ----------
def test_dashboard_summary(auth):
    r = auth.get(f"{API}/dashboard/summary")
    assert r.status_code == 200
    d = r.json()
    for k in ["spend", "revenue", "roas", "leads", "top_campaigns"]:
        assert k in d
    assert isinstance(d["top_campaigns"], list)


def test_dashboard_summary_per_client(auth, clients):
    cid = clients[0]["id"]
    r = auth.get(f"{API}/dashboard/summary", params={"clientId": cid})
    assert r.status_code == 200


# ---------- ROAS ----------
def test_roas(auth, clients):
    cid = clients[0]["id"]
    r = auth.get(f"{API}/roas", params={"clientId": cid})
    assert r.status_code == 200
    d = r.json()
    assert "campaigns" in d and "recommendations" in d
    if d["campaigns"]:
        assert "spark" in d["campaigns"][0] and "roas" in d["campaigns"][0]


# ---------- conversations ----------
@pytest.fixture(scope="session")
def first_conv(auth, clients):
    cid = clients[0]["id"]
    r = auth.get(f"{API}/conversations", params={"clientId": cid})
    assert r.status_code == 200
    convs = r.json()["conversations"]
    assert len(convs) > 0, "no seeded conversations"
    return convs[0]


def test_get_conversation(auth, first_conv):
    r = auth.get(f"{API}/conversations/{first_conv['id']}")
    assert r.status_code == 200
    assert "messages" in r.json() and "lead" in r.json()


def test_conversation_ai_reply(auth, first_conv):
    # real Claude call - 3-10s
    r = auth.post(f"{API}/conversations/{first_conv['id']}/reply",
                  json={"body": "How much does it cost?"}, timeout=30)
    assert r.status_code == 200, r.text
    reply = r.json()["reply"]
    assert isinstance(reply, str) and len(reply) > 5
    # verify persisted in thread
    r2 = auth.get(f"{API}/conversations/{first_conv['id']}")
    bodies = [m["body"] for m in r2.json()["messages"]]
    assert any("How much does it cost?" in b for b in bodies)
    assert reply in bodies


def test_conversation_takeover(auth, first_conv):
    r = auth.post(f"{API}/conversations/{first_conv['id']}/takeover")
    assert r.status_code == 200
    state1 = r.json()["assigned_to_human"]
    r2 = auth.post(f"{API}/conversations/{first_conv['id']}/takeover")
    assert r2.json()["assigned_to_human"] != state1


# ---------- recoveries ----------
def test_recoveries(auth, clients):
    r = auth.get(f"{API}/recoveries", params={"clientId": clients[0]["id"]})
    assert r.status_code == 200
    d = r.json()
    assert "stats" in d and "jobs" in d


# ---------- reports ----------
def test_reports_list(auth, clients):
    r = auth.get(f"{API}/reports", params={"clientId": clients[0]["id"]})
    assert r.status_code == 200
    assert "reports" in r.json()


def test_generate_report_ai(auth, clients):
    cid = clients[0]["id"]
    r = auth.post(f"{API}/reports/generate", params={"clientId": cid}, timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert "id" in d and "content" in d
    md = d["content"].get("markdown") or d["content"].get("summary")
    assert md and len(md) > 50


# ---------- creative ----------
def test_creative_list(auth, clients):
    r = auth.get(f"{API}/creative", params={"clientId": clients[0]["id"]})
    assert r.status_code == 200
    d = r.json()
    for k in ["creatives", "tests", "briefs"]:
        assert k in d


def test_creative_brief_ai(auth, clients):
    cid = clients[0]["id"]
    r = auth.post(f"{API}/creative/brief",
                  json={"objective": "Q1 awareness reels", "clientId": cid}, timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["content"] and len(d["content"]) > 30


# ---------- alerts ----------
def test_alerts(auth):
    r = auth.get(f"{API}/alerts")
    assert r.status_code == 200
    d = r.json()
    assert "alerts" in d and "rules" in d


def test_alert_resolve(auth):
    d = auth.get(f"{API}/alerts").json()
    if d["alerts"]:
        aid = d["alerts"][0]["id"]
        r = auth.post(f"{API}/alerts/{aid}/resolve")
        assert r.status_code == 200
    else:
        pytest.skip("no active alerts to resolve")


# ---------- pnl ----------
def test_pnl(auth):
    r = auth.get(f"{API}/pnl")
    assert r.status_code == 200
    d = r.json()
    for k in ["total_billed", "rows", "hourly_rate"]:
        assert k in d


# ---------- integrations ----------
def test_integrations(auth, clients):
    cid = clients[0]["id"]
    r = auth.get(f"{API}/integrations", params={"clientId": cid})
    assert r.status_code == 200
    conns = r.json()["connections"]
    assert len(conns) > 0
    conn_id = conns[0]["id"]
    orig_status = conns[0]["status"]
    # toggle status
    r2 = auth.put(f"{API}/integrations/{conn_id}",
                  json={"status": "ACTIVE", "display_name": "Test", "config": {"key": "x"}})
    assert r2.status_code == 200
    assert r2.json()["status"] == "ACTIVE"
    # restore
    auth.put(f"{API}/integrations/{conn_id}",
             json={"status": orig_status, "display_name": None, "config": {}})


# ---------- brand voice + ai test ----------
def test_brand_voice_get_update(auth, clients):
    cid = clients[0]["id"]
    r = auth.get(f"{API}/brand-voice", params={"clientId": cid})
    assert r.status_code == 200
    body = {"clientId": cid, "tone": "friendly", "language": "Hinglish",
            "product_summary": "Premium beauty products", "pricing_info": "₹999-₹4999",
            "faqs": "", "objections": "", "shipping_info": "", "do_not_say": "",
            "max_discount": 15}
    r2 = auth.put(f"{API}/brand-voice", json=body)
    assert r2.status_code == 200
    r3 = auth.get(f"{API}/brand-voice", params={"clientId": cid})
    assert r3.json()["brand_voice"]["max_discount"] == 15


def test_ai_test_endpoint(auth, clients):
    cid = clients[0]["id"]
    r = auth.post(f"{API}/ai/test", json={"clientId": cid, "message": "Hi, tell me about your products"}, timeout=30)
    assert r.status_code == 200
    reply = r.json()["reply"]
    assert isinstance(reply, str) and len(reply) > 5


# ---------- portal ----------
def test_portal_public(session, clients):
    token = clients[0]["portal_token"]
    # no auth header
    bare = requests.Session()
    r = bare.get(f"{API}/portal/{token}")
    assert r.status_code == 200, r.text
    d = r.json()
    for k in ["client", "agency", "metrics", "campaigns"]:
        assert k in d


def test_portal_invalid(session):
    bare = requests.Session()
    r = bare.get(f"{API}/portal/invalid-token-xyz")
    assert r.status_code == 404
