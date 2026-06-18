import os
import json
import asyncio
import random
from datetime import timedelta
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, APIRouter, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession
from dotenv import load_dotenv

from database import get_db, engine, Base, SessionLocal
import models as m
from models import now, uid
from auth import hash_password, verify_password, create_token, get_current_user
import ai
from onboarding_defaults import DEFAULT_FIELDS, DEFAULT_WELCOME, MAP_OPTIONS

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="Conicorn API", lifespan=lifespan)
api = APIRouter(prefix="/api")

app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)


# ───────────── helpers ─────────────
def roas(rev, spend):
    return round(rev / spend, 2) if spend else 0.0


async def agency_clients(db, agency_id):
    return (await db.execute(select(m.Client).where(m.Client.agency_id == agency_id))).scalars().all()


async def resolve_client(db, user, client_id):
    q = select(m.Client).where(m.Client.agency_id == user.agency_id)
    if client_id:
        q = q.where(m.Client.id == client_id)
    c = (await db.execute(q.limit(1))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Client not found")
    return c


async def assert_owns(db, user, client_id):
    """Tenant guard: ensure client_id belongs to the requesting user's agency."""
    c = (await db.execute(select(m.Client).where(
        m.Client.id == client_id, m.Client.agency_id == user.agency_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Not found")
    return c


# ───────────── auth ─────────────
class RegisterIn(BaseModel):
    name: str
    email: EmailStr
    password: str
    agency_name: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


@api.post("/auth/register")
async def register(body: RegisterIn, db: AsyncSession = Depends(get_db)):
    exists = (await db.execute(select(m.User).where(m.User.email == body.email))).scalar_one_or_none()
    if exists:
        raise HTTPException(409, "Email already registered")
    slug = body.agency_name.lower().replace(" ", "-")[:40] + "-" + uid()[:4]
    agency = m.Agency(name=body.agency_name, slug=slug)
    db.add(agency)
    await db.flush()
    user = m.User(agency_id=agency.id, email=body.email, name=body.name,
                  password_hash=hash_password(body.password), role="OWNER")
    db.add(user)
    await db.commit()
    return {"token": create_token(user.id),
            "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role,
                     "agency": {"id": agency.id, "name": agency.name}}}


@api.post("/auth/login")
async def login(body: LoginIn, db: AsyncSession = Depends(get_db)):
    user = (await db.execute(select(m.User).where(m.User.email == body.email))).scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    return {"token": create_token(user.id),
            "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role,
                     "agency": {"id": agency.id, "name": agency.name, "primary_color": agency.primary_color}}}


@api.get("/auth/me")
async def me(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role,
            "agency": {"id": agency.id, "name": agency.name, "primary_color": agency.primary_color}}


# ───────────── clients ─────────────
def client_dict(c):
    return {"id": c.id, "name": c.name, "slug": c.slug, "industry": c.industry,
            "health_score": c.health_score, "health_trend": c.health_trend,
            "monthly_budget": c.monthly_budget, "retainer": c.retainer, "color": c.color,
            "portal_token": c.portal_token, "contact_email": c.contact_email,
            "contact_phone": c.contact_phone, "website_url": c.website_url,
            "stage": c.stage, "onboarding_status": c.onboarding_status,
            "onboarding_token": c.onboarding_token, "details": c.details or {}, "notes": c.notes}


@api.get("/clients")
async def list_clients(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    out = []
    for c in await agency_clients(db, user.agency_id):
        camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
        spend = sum(x.spend for x in camps)
        rev = sum(x.revenue for x in camps)
        d = client_dict(c)
        d.update({"spend": spend, "revenue": rev, "roas": roas(rev, spend),
                  "campaigns": len(camps)})
        out.append(d)
    return out


class ClientIn(BaseModel):
    name: str
    industry: str | None = None
    monthly_budget: float = 500000
    retainer: float = 40000
    contact_email: str | None = None
    contact_phone: str | None = None
    website_url: str | None = None
    notes: str = ""


def base_url(request: Request) -> str:
    return os.environ.get("APP_URL", str(request.base_url)).rstrip("/")


async def fire_onboarding(db, c, request):
    """Mocked onboarding automation: 'sends' the form via email + WhatsApp, logs each send."""
    link = f"{base_url(request)}/onboard/{c.onboarding_token}"
    if c.contact_email:
        db.add(m.OnboardingLog(client_id=c.id, channel="EMAIL", recipient=c.contact_email, status="SENT"))
    if c.contact_phone:
        db.add(m.OnboardingLog(client_id=c.id, channel="WHATSAPP", recipient=c.contact_phone, status="SENT"))
    db.add(m.LiveEvent(client_id=c.id, type="AI_REPLY",
                       description=f"Onboarding form sent to {c.name} (email + WhatsApp)"))
    c.onboarding_status = "SENT"
    return link


@api.post("/clients")
async def create_client(body: ClientIn, request: Request, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    slug = body.name.lower().replace(" ", "-")[:40] + "-" + uid()[:4]
    c = m.Client(agency_id=user.agency_id, name=body.name, slug=slug, industry=body.industry,
                 monthly_budget=body.monthly_budget, retainer=body.retainer,
                 contact_email=body.contact_email, contact_phone=body.contact_phone,
                 website_url=body.website_url, notes=body.notes, stage="ONBOARDING",
                 onboarding_status="PENDING", health_score=70,
                 color=random.choice(["#6F9CEB", "#00C97A", "#3B9EFF", "#FFB020"]))
    db.add(c)
    await db.flush()
    db.add(m.BrandVoice(client_id=c.id))
    for ch in ["WHATSAPP", "INSTAGRAM", "FACEBOOK_MESSENGER", "META_ADS", "GOOGLE_ADS", "SHOPIFY", "RAZORPAY"]:
        db.add(m.ChannelConnection(client_id=c.id, channel=ch))
    link = await fire_onboarding(db, c, request)
    await db.commit()
    d = client_dict(c)
    d["onboarding_link"] = link
    return d


class ClientUpdate(BaseModel):
    name: str | None = None
    industry: str | None = None
    monthly_budget: float | None = None
    retainer: float | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    website_url: str | None = None
    notes: str | None = None
    stage: str | None = None
    details: dict | None = None


@api.get("/clients/{client_id}")
async def get_client(client_id: str, request: Request, user: m.User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    c = await assert_owns(db, user, client_id)
    conns = (await db.execute(select(m.ChannelConnection).where(m.ChannelConnection.client_id == c.id))).scalars().all()
    logs = (await db.execute(select(m.OnboardingLog).where(m.OnboardingLog.client_id == c.id)
                             .order_by(desc(m.OnboardingLog.created_at)))).scalars().all()
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
    spend = sum(x.spend for x in camps); rev = sum(x.revenue for x in camps)
    base = base_url(request)
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == c.agency_id))).scalar_one()
    per_client = {"SHOPIFY", "RAZORPAY"}
    meta_family = {"META_ADS", "INSTAGRAM", "FACEBOOK_MESSENGER", "WHATSAPP"}

    def ch_payload(x):
        if x.channel in per_client:
            wt, url = "per_client", f"{base}/api/webhooks/{x.channel.lower()}/{c.portal_token}"
        elif x.channel in meta_family:
            wt, url = "agency_meta", f"{base}/api/webhooks/meta/{agency.webhook_verify_token}"
        else:
            wt, url = "none", None
        return {"id": x.id, "channel": x.channel, "status": x.status, "display_name": x.display_name,
                "config": x.config or {}, "webhook_type": wt, "webhook_url": url}

    d = client_dict(c)
    d.update({
        "spend": spend, "revenue": rev, "roas": roas(rev, spend), "campaigns": len(camps),
        "onboarding_link": f"{base}/onboard/{c.onboarding_token}",
        "channels": [ch_payload(x) for x in conns],
        "campaign_list": sorted([{"id": x.id, "name": x.name, "platform": x.platform,
                                  "status": x.status, "spend": x.spend, "revenue": x.revenue,
                                  "roas": roas(x.revenue, x.spend), "leads": x.leads}
                                 for x in camps], key=lambda z: z["roas"], reverse=True),
        "onboarding_logs": [{"channel": l.channel, "recipient": l.recipient, "status": l.status,
                             "created_at": l.created_at.isoformat()} for l in logs],
    })
    return d


@api.put("/clients/{client_id}")
async def update_client(client_id: str, body: ClientUpdate, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    c = await assert_owns(db, user, client_id)
    for f in ["name", "industry", "monthly_budget", "retainer", "contact_email",
              "contact_phone", "website_url", "notes", "stage", "details"]:
        v = getattr(body, f)
        if v is not None:
            setattr(c, f, v)
    await db.commit()
    return client_dict(c)


@api.post("/clients/{client_id}/resend-onboarding")
async def resend_onboarding(client_id: str, request: Request, user: m.User = Depends(get_current_user),
                            db: AsyncSession = Depends(get_db)):
    c = await assert_owns(db, user, client_id)
    link = await fire_onboarding(db, c, request)
    await db.commit()
    return {"ok": True, "onboarding_link": link}


# ───────────── dashboard ─────────────
@api.get("/dashboard/summary")
async def dashboard(clientId: str | None = None, user: m.User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)):
    clients = await agency_clients(db, user.agency_id)
    if clientId:
        clients = [c for c in clients if c.id == clientId]
    cids = [c.id for c in clients]
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id.in_(cids)))).scalars().all()
    spend = sum(x.spend for x in camps)
    rev = sum(x.revenue for x in camps)
    leads = sum(x.leads for x in camps)
    recs = (await db.execute(select(m.RecoveryJob).where(m.RecoveryJob.client_id.in_(cids)))).scalars().all()
    won = [r for r in recs if r.status == "CONVERTED"]
    convs = (await db.execute(select(m.Conversation).where(m.Conversation.client_id.in_(cids)))).scalars().all()
    top = sorted(camps, key=lambda x: x.spend, reverse=True)[:5]
    return {
        "spend": spend, "revenue": rev, "roas": roas(rev, spend), "leads": leads,
        "spend_delta": round(random.uniform(-12, 18), 1),
        "revenue_delta": round(random.uniform(-8, 24), 1),
        "leads_delta": random.randint(-5, 22),
        "recovery_rate": round(len(won) / len(recs) * 100, 1) if recs else 0,
        "revenue_recovered": sum(r.revenue for r in won),
        "dead_revived": len([r for r in recs if r.type == "DEAD_LEAD"]),
        "active_conversations": len([c for c in convs if c.status == "OPEN"]),
        "top_campaigns": [{"id": t.id, "name": t.name, "platform": t.platform, "spend": t.spend,
                           "revenue": t.revenue, "roas": roas(t.revenue, t.spend),
                           "status": t.status} for t in top],
    }


# ───────────── live feed (SSE) ─────────────
ICON_MAP = {
    "AD_CLICK": "Ad click → conversation started",
    "WA_MSG": "WhatsApp message received",
    "AI_REPLY": "AI responded to lead",
    "SALE": "Sale made",
    "CART_ABANDON": "Cart abandoned",
    "RECOVERY_SENT": "Recovery message sent",
    "RECOVERY_WON": "Recovery converted",
}


@api.get("/events/live-feed")
async def live_feed(clientId: str | None = None, db: AsyncSession = Depends(get_db)):
    async def gen():
        q = select(m.LiveEvent)
        if clientId:
            q = q.where(m.LiveEvent.client_id == clientId)
        rows = (await db.execute(q.order_by(desc(m.LiveEvent.created_at)).limit(15))).scalars().all()
        for r in reversed(rows):
            payload = {"id": r.id, "type": r.type, "description": r.description,
                       "revenue": r.revenue, "time": r.created_at.isoformat()}
            yield f"data: {json.dumps(payload)}\n\n"
        # synthesize new events
        names = ["Aarav", "Diya", "Kabir", "Ananya", "Vivaan", "Isha", "Reyansh"]
        while True:
            await asyncio.sleep(random.uniform(3, 7))
            et = random.choice(list(ICON_MAP.keys()))
            rev = random.choice([1499, 2999, 4999, 6999]) if et in ("SALE", "RECOVERY_WON") else None
            payload = {"id": uid(), "type": et,
                       "description": f"{ICON_MAP[et]} — {random.choice(names)}",
                       "revenue": rev, "time": now().isoformat()}
            yield f"data: {json.dumps(payload)}\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ───────────── roas ─────────────
@api.get("/roas")
async def roas_dash(clientId: str | None = None, user: m.User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
    out = []
    for camp in camps:
        mets = (await db.execute(select(m.CampaignMetric).where(m.CampaignMetric.campaign_id == camp.id)
                                 .order_by(m.CampaignMetric.date))).scalars().all()
        spark = [round(roas(x.revenue, x.spend), 2) for x in mets]
        out.append({"id": camp.id, "name": camp.name, "platform": camp.platform,
                    "status": camp.status, "budget": camp.budget_daily, "spend": camp.spend,
                    "revenue": camp.revenue, "roas": roas(camp.revenue, camp.spend),
                    "leads": camp.leads, "cpl": round(camp.spend / camp.leads, 0) if camp.leads else 0,
                    "spark": spark})
    out.sort(key=lambda x: x["spend"], reverse=True)
    scale = [x["name"] for x in out if x["roas"] > 3][:2]
    kill = [x["name"] for x in out if x["roas"] < 1][:3]
    return {"client": client_dict(c), "campaigns": out,
            "recommendations": {"scale": scale, "kill": kill}}


# ───────────── conversations ─────────────
@api.get("/conversations")
async def list_conversations(clientId: str | None = None, user: m.User = Depends(get_current_user),
                             db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    convs = (await db.execute(select(m.Conversation).where(m.Conversation.client_id == c.id)
                              .order_by(desc(m.Conversation.last_message_at)))).scalars().all()
    out = []
    for cv in convs:
        lead = (await db.execute(select(m.Lead).where(m.Lead.id == cv.lead_id))).scalar_one()
        last = (await db.execute(select(m.Message).where(m.Message.conversation_id == cv.id)
                                 .order_by(desc(m.Message.created_at)).limit(1))).scalar_one_or_none()
        out.append({"id": cv.id, "lead_name": lead.name, "channel": cv.channel,
                    "status": cv.status, "assigned_to_human": cv.assigned_to_human,
                    "sentiment": cv.sentiment, "intent": lead.intent,
                    "last_message": last.body if last else "",
                    "last_message_at": cv.last_message_at.isoformat()})
    return {"client": client_dict(c), "conversations": out}


@api.get("/conversations/{conv_id}")
async def get_conversation(conv_id: str, user: m.User = Depends(get_current_user),
                           db: AsyncSession = Depends(get_db)):
    cv = (await db.execute(select(m.Conversation).where(m.Conversation.id == conv_id))).scalar_one_or_none()
    if not cv:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, cv.client_id)
    lead = (await db.execute(select(m.Lead).where(m.Lead.id == cv.lead_id))).scalar_one()
    msgs = (await db.execute(select(m.Message).where(m.Message.conversation_id == conv_id)
                             .order_by(m.Message.created_at))).scalars().all()
    return {"id": cv.id, "channel": cv.channel, "status": cv.status,
            "assigned_to_human": cv.assigned_to_human, "sentiment": cv.sentiment,
            "lead": {"name": lead.name, "phone": lead.phone, "email": lead.email,
                     "intent": lead.intent, "source_campaign": lead.source_campaign},
            "messages": [{"id": x.id, "sender": x.sender, "body": x.body,
                          "time": x.created_at.isoformat()} for x in msgs]}


class MessageIn(BaseModel):
    body: str


@api.post("/conversations/{conv_id}/reply")
async def ai_reply(conv_id: str, body: MessageIn, user: m.User = Depends(get_current_user),
                   db: AsyncSession = Depends(get_db)):
    cv = (await db.execute(select(m.Conversation).where(m.Conversation.id == conv_id))).scalar_one_or_none()
    if not cv:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, cv.client_id)
    lead = (await db.execute(select(m.Lead).where(m.Lead.id == cv.lead_id))).scalar_one()
    bv = (await db.execute(select(m.BrandVoice).where(m.BrandVoice.client_id == cv.client_id))).scalar_one_or_none()
    client = (await db.execute(select(m.Client).where(m.Client.id == cv.client_id))).scalar_one()
    # save user message
    db.add(m.Message(conversation_id=conv_id, sender="USER", body=body.body))
    msgs = (await db.execute(select(m.Message).where(m.Message.conversation_id == conv_id)
                             .order_by(m.Message.created_at))).scalars().all()
    history = "\n".join(f"{x.sender}: {x.body}" for x in msgs[-10:])
    system = f"""You are {client.name}'s AI sales assistant chatting with a potential customer.
TONE: {bv.tone if bv else 'friendly'}. LANGUAGE: {bv.language if bv else 'Hinglish'}.
ABOUT: {bv.product_summary if bv else ''}
PRICING: {bv.pricing_info if bv else ''}
RULES: Keep replies to 2-3 sentences. End with a question. Never make up info. You can offer up to {bv.max_discount if bv else 10}% discount."""
    try:
        reply = await ai.ask(system, f"Conversation so far:\n{history}\n\nCustomer just said: {body.body}\nReply as the assistant:", session_id=conv_id)
    except Exception as e:
        reply = f"(AI unavailable: {str(e)[:60]}) Thanks for reaching out! How can I help you today?"
    db.add(m.Message(conversation_id=conv_id, sender="AI", body=reply))
    cv.last_message_at = now()
    await db.commit()
    return {"reply": reply}


@api.post("/conversations/{conv_id}/takeover")
async def takeover(conv_id: str, user: m.User = Depends(get_current_user),
                   db: AsyncSession = Depends(get_db)):
    cv = (await db.execute(select(m.Conversation).where(m.Conversation.id == conv_id))).scalar_one_or_none()
    if not cv:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, cv.client_id)
    cv.assigned_to_human = not cv.assigned_to_human
    cv.status = "HUMAN" if cv.assigned_to_human else "OPEN"
    await db.commit()
    return {"assigned_to_human": cv.assigned_to_human}


# ───────────── recoveries ─────────────
@api.get("/recoveries")
async def recoveries(clientId: str | None = None, user: m.User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    jobs = (await db.execute(select(m.RecoveryJob).where(m.RecoveryJob.client_id == c.id)
                             .order_by(desc(m.RecoveryJob.created_at)))).scalars().all()
    won = [j for j in jobs if j.status == "CONVERTED"]
    return {"client": client_dict(c),
            "stats": {"sent": len(jobs), "rate": round(len(won)/len(jobs)*100, 1) if jobs else 0,
                      "recovered": sum(j.revenue for j in won), "avg_response": random.randint(3, 12)},
            "jobs": [{"id": j.id, "lead_name": j.lead_name, "product": j.product,
                      "cart_value": j.cart_value, "type": j.type, "status": j.status,
                      "revenue": j.revenue, "message": j.message,
                      "created_at": j.created_at.isoformat()} for j in jobs]}


# ───────────── reports ─────────────
@api.get("/reports")
async def reports(clientId: str | None = None, user: m.User = Depends(get_current_user),
                  db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    rep = (await db.execute(select(m.WeeklyReport).where(m.WeeklyReport.client_id == c.id)
                            .order_by(desc(m.WeeklyReport.created_at)))).scalars().all()
    return {"client": client_dict(c),
            "reports": [{"id": r.id, "date_range": r.date_range, "status": r.status,
                         "open_rate": r.open_rate, "content": r.content} for r in rep]}


@api.post("/reports/generate")
async def generate_report(clientId: str | None = None, user: m.User = Depends(get_current_user),
                          db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
    data = [{"name": x.name, "spend": x.spend, "revenue": x.revenue,
             "roas": roas(x.revenue, x.spend)} for x in camps]
    spend = sum(x.spend for x in camps)
    rev = sum(x.revenue for x in camps)
    system = "You are a senior performance marketing strategist. Be specific, data-driven, reference actual campaign names and numbers. Output clean markdown with these sections: ## Executive Summary, ## What Worked, ## Kill Immediately, ## Scale These, ## Angles To Test, ## Next Week Focus."
    prompt = f"Generate a weekly strategy report for {c.name} ({c.industry}).\nTotal spend ₹{spend:,.0f}, revenue ₹{rev:,.0f}, ROAS {roas(rev,spend)}x.\nCampaigns: {json.dumps(data)}"
    try:
        md = await ai.ask(system, prompt, session_id=f"report-{c.id}")
    except Exception as e:
        md = f"## Executive Summary\nReport generation unavailable ({str(e)[:50]})."
    r = m.WeeklyReport(client_id=c.id,
                       date_range=f"{(now()-timedelta(days=7)).strftime('%d %b')} – {now().strftime('%d %b')}",
                       status="DRAFT", open_rate=0,
                       content={"summary": md, "roas": roas(rev, spend), "revenue": rev,
                                "leads": sum(x.leads for x in camps), "markdown": md})
    db.add(r)
    await db.commit()
    return {"id": r.id, "content": r.content}


# ───────────── creative ─────────────
@api.get("/creative")
async def creative(clientId: str | None = None, user: m.User = Depends(get_current_user),
                   db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    tests = (await db.execute(select(m.AbTest).where(m.AbTest.client_id == c.id))).scalars().all()
    briefs = (await db.execute(select(m.CreativeBrief).where(m.CreativeBrief.client_id == c.id)
                               .order_by(desc(m.CreativeBrief.created_at)))).scalars().all()
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
    creatives = []
    fatigues = ["Fresh", "Fresh", "Fading", "Refresh now"]
    for i, camp in enumerate(camps):
        creatives.append({"id": camp.id, "name": camp.name, "type": random.choice(["REEL", "STATIC", "CAROUSEL"]),
                          "days_running": random.randint(4, 45), "roas": roas(camp.revenue, camp.spend),
                          "spend": camp.spend, "revenue": camp.revenue,
                          "fatigue": fatigues[i % len(fatigues)]})
    return {"client": client_dict(c),
            "creatives": creatives,
            "tests": [{"id": t.id, "name": t.name, "status": t.status, "variant_a": t.variant_a,
                       "variant_b": t.variant_b, "winner": t.winner} for t in tests],
            "briefs": [{"id": b.id, "objective": b.objective, "angle": b.angle, "status": b.status,
                        "content": b.content} for b in briefs]}


class BriefIn(BaseModel):
    objective: str
    clientId: str | None = None


@api.post("/creative/brief")
async def gen_brief(body: BriefIn, user: m.User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, body.clientId)
    system = "You are a creative strategist for paid social. Output a tight creative brief in markdown with: Hook ideas (3), Angle, Format & specs, CTA, Reference notes. Be punchy and specific."
    try:
        md = await ai.ask(system, f"Brief objective: {body.objective}. Brand: {c.name}, industry {c.industry}.", session_id=f"brief-{c.id}")
    except Exception as e:
        md = f"Brief generation unavailable ({str(e)[:50]})."
    b = m.CreativeBrief(client_id=c.id, objective=body.objective, angle="AI-generated",
                        status="READY", content=md)
    db.add(b)
    await db.commit()
    return {"id": b.id, "objective": b.objective, "content": md}


# ───────────── alerts ─────────────
@api.get("/alerts")
async def alerts(clientId: str | None = None, user: m.User = Depends(get_current_user),
                 db: AsyncSession = Depends(get_db)):
    clients = await agency_clients(db, user.agency_id)
    if clientId:
        clients = [c for c in clients if c.id == clientId]
    cids = [c.id for c in clients]
    al = (await db.execute(select(m.Alert).where(m.Alert.client_id.in_(cids))
                           .order_by(desc(m.Alert.created_at)))).scalars().all()
    rules = (await db.execute(select(m.AlertRule).where(m.AlertRule.client_id.in_(cids)))).scalars().all()
    return {"alerts": [{"id": a.id, "severity": a.severity, "type": a.type,
                        "description": a.description, "campaign_name": a.campaign_name,
                        "resolved": a.resolved} for a in al if not a.resolved],
            "rules": [{"id": r.id, "name": r.name, "type": r.type, "scope": r.scope,
                       "threshold": r.threshold, "notify_via": r.notify_via,
                       "config": r.config or {}, "enabled": r.enabled} for r in rules]}


ALERT_TYPES = [
    {"value": "ROAS_DROP", "label": "ROAS drop", "unit": "x", "comparator": "below", "default": 2.0},
    {"value": "BUDGET_PACING", "label": "Budget pacing", "unit": "%", "comparator": "above", "default": 150},
    {"value": "CPM_SPIKE", "label": "CPM spike", "unit": "%", "comparator": "above", "default": 40},
    {"value": "CTR_DROP", "label": "CTR drop", "unit": "%", "comparator": "below", "default": 1.0},
    {"value": "SPEND_SPIKE", "label": "Spend spike", "unit": "%", "comparator": "above", "default": 50},
    {"value": "DAILY_SPEND_CAP", "label": "Daily spend cap", "unit": "₹", "comparator": "above", "default": 50000},
    {"value": "NO_CONVERSIONS", "label": "No conversions in X hrs", "unit": "hrs", "comparator": "above", "default": 6},
    {"value": "CUSTOM", "label": "Custom metric", "unit": "", "comparator": "above", "default": 0},
]


@api.get("/alert-types")
async def alert_types(user: m.User = Depends(get_current_user)):
    return {"types": ALERT_TYPES}


class AlertRuleIn(BaseModel):
    clientId: str
    name: str = ""
    type: str
    scope: str = "All campaigns"
    campaign_name: str | None = None
    comparator: str = "above"
    value: float = 0
    unit: str = ""
    notify_via: list[str] = ["In-app"]
    quiet_hours: bool = False
    enabled: bool = False


def rule_threshold(b: "AlertRuleIn") -> str:
    label = next((t["label"] for t in ALERT_TYPES if t["value"] == b.type), b.type)
    return f"{label} {b.comparator} {b.value}{b.unit}"


@api.post("/alert-rules")
async def create_rule(body: AlertRuleIn, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    await assert_owns(db, user, body.clientId)
    r = m.AlertRule(client_id=body.clientId, name=body.name or rule_threshold(body),
                    type=body.type, scope=body.campaign_name or body.scope,
                    threshold=rule_threshold(body), notify_via=", ".join(body.notify_via),
                    enabled=body.enabled,
                    config={"comparator": body.comparator, "value": body.value, "unit": body.unit,
                            "notify_via": body.notify_via, "quiet_hours": body.quiet_hours,
                            "campaign_name": body.campaign_name})
    db.add(r)
    await db.commit()
    return {"id": r.id}


@api.put("/alert-rules/{rule_id}")
async def update_rule(rule_id: str, body: AlertRuleIn, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    r = (await db.execute(select(m.AlertRule).where(m.AlertRule.id == rule_id))).scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, r.client_id)
    r.name = body.name or rule_threshold(body)
    r.type = body.type
    r.scope = body.campaign_name or body.scope
    r.threshold = rule_threshold(body)
    r.notify_via = ", ".join(body.notify_via)
    r.enabled = body.enabled
    r.config = {"comparator": body.comparator, "value": body.value, "unit": body.unit,
                "notify_via": body.notify_via, "quiet_hours": body.quiet_hours,
                "campaign_name": body.campaign_name}
    await db.commit()
    return {"ok": True}


@api.post("/alert-rules/{rule_id}/toggle")
async def toggle_rule(rule_id: str, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    r = (await db.execute(select(m.AlertRule).where(m.AlertRule.id == rule_id))).scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, r.client_id)
    r.enabled = not r.enabled
    await db.commit()
    return {"enabled": r.enabled}


@api.delete("/alert-rules/{rule_id}")
async def delete_rule(rule_id: str, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    r = (await db.execute(select(m.AlertRule).where(m.AlertRule.id == rule_id))).scalar_one_or_none()
    if not r:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, r.client_id)
    await db.delete(r)
    await db.commit()
    return {"ok": True}


# ───────────── onboarding template (agency) ─────────────
async def get_or_create_template(db, agency_id):
    t = (await db.execute(select(m.OnboardingTemplate).where(
        m.OnboardingTemplate.agency_id == agency_id))).scalar_one_or_none()
    if not t:
        t = m.OnboardingTemplate(agency_id=agency_id, welcome_message=DEFAULT_WELCOME, fields=DEFAULT_FIELDS)
        db.add(t)
        await db.commit()
    return t


@api.get("/onboarding/template")
async def get_template(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    t = await get_or_create_template(db, user.agency_id)
    return {"welcome_message": t.welcome_message, "fields": t.fields, "map_options": MAP_OPTIONS}


class TemplateIn(BaseModel):
    welcome_message: str = ""
    fields: list = []


@api.put("/onboarding/template")
async def save_template(body: TemplateIn, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    t = await get_or_create_template(db, user.agency_id)
    t.welcome_message = body.welcome_message
    t.fields = body.fields
    t.updated_at = now()
    await db.commit()
    return {"ok": True}


# ───────────── public onboarding form ─────────────
@api.get("/onboard/{token}")
async def onboard_get(token: str, db: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(m.Client).where(m.Client.onboarding_token == token))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Onboarding form not found")
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == c.agency_id))).scalar_one()
    t = await get_or_create_template(db, c.agency_id)
    return {"client_name": c.name, "status": c.onboarding_status,
            "agency": {"name": agency.name, "primary_color": agency.primary_color},
            "welcome_message": t.welcome_message, "fields": t.fields, "answers": c.details or {}}


class OnboardSubmit(BaseModel):
    answers: dict


@api.post("/onboard/{token}")
async def onboard_submit(token: str, body: OnboardSubmit, db: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(m.Client).where(m.Client.onboarding_token == token))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Onboarding form not found")
    t = await get_or_create_template(db, c.agency_id)
    bv = (await db.execute(select(m.BrandVoice).where(m.BrandVoice.client_id == c.id))).scalar_one_or_none()
    if not bv:
        bv = m.BrandVoice(client_id=c.id); db.add(bv)
    c.details = body.answers
    # map answers to client / brand voice / channels
    for f in t.fields:
        val = body.answers.get(f["id"])
        if not val:
            continue
        mp = f.get("maps_to") or ""
        if mp.startswith("client."):
            setattr(c, mp.split(".", 1)[1], val)
        elif mp.startswith("brand_voice."):
            setattr(bv, mp.split(".", 1)[1], val)
        elif mp.startswith("channel."):
            ch = mp.split(".", 1)[1]
            conn = (await db.execute(select(m.ChannelConnection).where(
                m.ChannelConnection.client_id == c.id, m.ChannelConnection.channel == ch))).scalar_one_or_none()
            if conn:
                conn.display_name = str(val)
                conn.config = {**(conn.config or {}), "from_onboarding": str(val)}
                conn.status = "ACTIVE"
                conn.last_synced_at = now()
    c.onboarding_status = "SUBMITTED"
    db.add(m.LiveEvent(client_id=c.id, type="RECOVERY_WON",
                       description=f"{c.name} completed onboarding form ✅"))
    await db.commit()
    return {"ok": True}


# ───────────── webhook receivers (mocked) ─────────────
@api.get("/webhooks/{channel}/{token}")
async def webhook_verify(channel: str, token: str):
    # Meta-style verification echo
    return {"status": "verified", "channel": channel}


@api.post("/webhooks/{channel}/{token}")
async def webhook_receive(channel: str, token: str, db: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(m.Client).where(m.Client.portal_token == token))).scalar_one_or_none()
    if c:
        db.add(m.LiveEvent(client_id=c.id, type="WA_MSG",
                           description=f"{channel.title()} webhook event received"))
        await db.commit()
    return {"received": True}


@api.post("/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    a = (await db.execute(select(m.Alert).where(m.Alert.id == alert_id))).scalar_one_or_none()
    if a:
        await assert_owns(db, user, a.client_id)
        a.resolved = True
        await db.commit()
    return {"ok": True}


# ───────────── pnl ─────────────
@api.get("/pnl")
async def pnl(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    clients = await agency_clients(db, user.agency_id)
    rows = []
    total_billed = total_hours = 0
    for c in clients:
        logs = (await db.execute(select(m.TimeLog).where(m.TimeLog.client_id == c.id))).scalars().all()
        inv = (await db.execute(select(m.Invoice).where(m.Invoice.client_id == c.id)
                                .order_by(desc(m.Invoice.created_at)).limit(1))).scalar_one_or_none()
        hours = sum(l.hours for l in logs)
        billed = inv.total if inv else c.retainer
        cost = hours * agency.hourly_rate
        margin = round((billed - cost) / billed * 100, 1) if billed else 0
        total_billed += billed
        total_hours += hours
        rows.append({"client": c.name, "retainer": c.retainer,
                     "perf_bonus": inv.perf_bonus if inv else 0, "total_billed": billed,
                     "hours": round(hours, 1), "effective_rate": round(billed / hours, 0) if hours else 0,
                     "margin": margin, "health": c.health_score, "color": c.color})
    best = max(rows, key=lambda x: x["margin"]) if rows else None
    return {"total_billed": total_billed, "total_hours": round(total_hours, 1),
            "avg_rate": round(total_billed / total_hours, 0) if total_hours else 0,
            "best_client": best["client"] if best else "-",
            "hourly_rate": agency.hourly_rate, "rows": rows}


# ───────────── integrations / brand voice ─────────────
@api.get("/integrations")
async def get_integrations(clientId: str | None = None, user: m.User = Depends(get_current_user),
                           db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    conns = (await db.execute(select(m.ChannelConnection).where(m.ChannelConnection.client_id == c.id))).scalars().all()
    return {"client": client_dict(c),
            "connections": [{"id": x.id, "channel": x.channel, "status": x.status,
                             "display_name": x.display_name,
                             "last_synced_at": x.last_synced_at.isoformat() if x.last_synced_at else None}
                            for x in conns]}


class ConnIn(BaseModel):
    status: str
    display_name: str | None = None
    config: dict = {}


@api.put("/integrations/{conn_id}")
async def update_integration(conn_id: str, body: ConnIn, user: m.User = Depends(get_current_user),
                             db: AsyncSession = Depends(get_db)):
    conn = (await db.execute(select(m.ChannelConnection).where(m.ChannelConnection.id == conn_id))).scalar_one_or_none()
    if not conn:
        raise HTTPException(404, "Not found")
    await assert_owns(db, user, conn.client_id)
    conn.status = body.status
    conn.display_name = body.display_name
    conn.config = body.config
    conn.last_synced_at = now() if body.status == "ACTIVE" else None
    await db.commit()
    return {"ok": True, "status": conn.status}


@api.get("/brand-voice")
async def get_brand_voice(clientId: str | None = None, user: m.User = Depends(get_current_user),
                          db: AsyncSession = Depends(get_db)):
    c = await resolve_client(db, user, clientId)
    bv = (await db.execute(select(m.BrandVoice).where(m.BrandVoice.client_id == c.id))).scalar_one_or_none()
    if not bv:
        bv = m.BrandVoice(client_id=c.id)
        db.add(bv)
        await db.commit()
    return {"client": client_dict(c),
            "brand_voice": {"tone": bv.tone, "language": bv.language, "product_summary": bv.product_summary,
                            "pricing_info": bv.pricing_info, "faqs": bv.faqs, "objections": bv.objections,
                            "shipping_info": bv.shipping_info, "do_not_say": bv.do_not_say,
                            "max_discount": bv.max_discount}}


class BrandVoiceIn(BaseModel):
    clientId: str
    tone: str = ""
    language: str = "Hinglish"
    product_summary: str = ""
    pricing_info: str = ""
    faqs: str = ""
    objections: str = ""
    shipping_info: str = ""
    do_not_say: str = ""
    max_discount: int = 10


@api.put("/brand-voice")
async def update_brand_voice(body: BrandVoiceIn, user: m.User = Depends(get_current_user),
                             db: AsyncSession = Depends(get_db)):
    await assert_owns(db, user, body.clientId)
    bv = (await db.execute(select(m.BrandVoice).where(m.BrandVoice.client_id == body.clientId))).scalar_one_or_none()
    if not bv:
        bv = m.BrandVoice(client_id=body.clientId)
        db.add(bv)
    for f in ["tone", "language", "product_summary", "pricing_info", "faqs", "objections",
              "shipping_info", "do_not_say", "max_discount"]:
        setattr(bv, f, getattr(body, f))
    await db.commit()
    return {"ok": True}


class TestMsgIn(BaseModel):
    clientId: str
    message: str


@api.post("/ai/test")
async def ai_test(body: TestMsgIn, user: m.User = Depends(get_current_user),
                  db: AsyncSession = Depends(get_db)):
    c = await assert_owns(db, user, body.clientId)
    bv = (await db.execute(select(m.BrandVoice).where(m.BrandVoice.client_id == body.clientId))).scalar_one_or_none()
    system = f"""You are {c.name if c else 'the brand'}'s AI sales assistant.
TONE: {bv.tone if bv else 'friendly'}. LANGUAGE: {bv.language if bv else 'Hinglish'}.
ABOUT: {bv.product_summary if bv else ''}. PRICING: {bv.pricing_info if bv else ''}.
Keep replies to 2-3 sentences, end with a question."""
    try:
        reply = await ai.ask(system, body.message, session_id=f"test-{body.clientId}")
    except Exception as e:
        reply = f"(AI unavailable: {str(e)[:60]})"
    return {"reply": reply}


# ───────────── portal (public) ─────────────
@api.get("/portal/{token}")
async def portal(token: str, db: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(m.Client).where(m.Client.portal_token == token))).scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Portal not found")
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == c.agency_id))).scalar_one()
    camps = (await db.execute(select(m.Campaign).where(m.Campaign.client_id == c.id))).scalars().all()
    spend = sum(x.spend for x in camps)
    rev = sum(x.revenue for x in camps)
    rep = (await db.execute(select(m.WeeklyReport).where(m.WeeklyReport.client_id == c.id)
                            .order_by(desc(m.WeeklyReport.created_at)).limit(1))).scalar_one_or_none()
    return {"client": {"name": c.name, "color": c.color, "industry": c.industry},
            "agency": {"name": agency.name, "primary_color": agency.primary_color},
            "metrics": {"spend": spend, "revenue": rev, "roas": roas(rev, spend),
                        "leads": sum(x.leads for x in camps)},
            "campaigns": [{"name": x.name, "platform": x.platform, "spend": x.spend,
                           "revenue": x.revenue, "roas": roas(x.revenue, x.spend)} for x in camps],
            "report": rep.content if rep else None}


@api.get("/health")
async def health():
    return {"status": "ok"}


# ───────────── agency settings ─────────────
PLANS = [
    {"id": "STARTER", "name": "Starter", "price": 2999, "client_limit": 3, "seats": 2,
     "features": ["3 clients", "2 team seats", "AI conversations", "Weekly reports"]},
    {"id": "GROWTH", "name": "Growth", "price": 7999, "client_limit": 10, "seats": 5,
     "features": ["10 clients", "5 team seats", "Recoveries", "Creative Lab", "Custom alerts"]},
    {"id": "AGENCY", "name": "Agency", "price": 19999, "client_limit": 30, "seats": 15,
     "features": ["30 clients", "15 team seats", "White-label portals", "Priority support", "P&L analytics"]},
]


def require_admin(user):
    if user.role not in ("OWNER", "ADMIN"):
        raise HTTPException(403, "Only owners and admins can manage this")


async def agency_payload(db, agency, request):
    users = (await db.execute(select(m.User).where(m.User.agency_id == agency.id))).scalars().all()
    clients = await agency_clients(db, agency.id)
    plan = next((p for p in PLANS if p["id"] == agency.plan), PLANS[2])
    base = base_url(request)
    return {
        "id": agency.id, "name": agency.name, "primary_color": agency.primary_color,
        "plan": agency.plan, "plan_name": plan["name"],
        "plan_expires_at": agency.plan_expires_at.isoformat() if agency.plan_expires_at else None,
        "billing_status": agency.billing_status,
        "seats_used": len(users), "seats_total": plan["seats"],
        "clients_used": len(clients), "clients_limit": plan["client_limit"],
        "meta_webhook_url": f"{base}/api/webhooks/meta/{agency.webhook_verify_token}",
        "meta_verify_token": agency.webhook_verify_token,
    }


@api.get("/agency")
async def get_agency(request: Request, user: m.User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    return await agency_payload(db, agency, request)


class AgencyUpdate(BaseModel):
    name: str | None = None
    primary_color: str | None = None


@api.put("/agency")
async def update_agency(body: AgencyUpdate, request: Request, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    require_admin(user)
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    if body.name is not None:
        agency.name = body.name
    if body.primary_color is not None:
        agency.primary_color = body.primary_color
    await db.commit()
    return await agency_payload(db, agency, request)


# ───────────── team ─────────────
@api.get("/team")
async def list_team(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    users = (await db.execute(select(m.User).where(m.User.agency_id == user.agency_id)
                              .order_by(m.User.created_at))).scalars().all()
    return [{"id": u.id, "name": u.name, "email": u.email, "role": u.role,
             "is_you": u.id == user.id} for u in users]


class InviteIn(BaseModel):
    name: str
    email: EmailStr
    role: str = "MEMBER"


@api.post("/team/invite")
async def invite_member(body: InviteIn, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    require_admin(user)
    exists = (await db.execute(select(m.User).where(m.User.email == body.email))).scalar_one_or_none()
    if exists:
        raise HTTPException(409, "A user with this email already exists")
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    plan = next((p for p in PLANS if p["id"] == agency.plan), PLANS[2])
    seats_used = len((await db.execute(select(m.User).where(m.User.agency_id == agency.id))).scalars().all())
    if seats_used >= plan["seats"]:
        raise HTTPException(402, f"Seat limit reached for {plan['name']} plan. Upgrade to add more.")
    temp = "conicorn-" + uid()[:6]
    member = m.User(agency_id=user.agency_id, email=body.email, name=body.name,
                    role=body.role if body.role in ("ADMIN", "MEMBER", "VIEWER") else "MEMBER",
                    password_hash=hash_password(temp))
    db.add(member)
    await db.commit()
    return {"id": member.id, "name": member.name, "email": member.email, "role": member.role,
            "temp_password": temp}


class RoleIn(BaseModel):
    role: str


@api.put("/team/{member_id}/role")
async def change_role(member_id: str, body: RoleIn, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    require_admin(user)
    mem = (await db.execute(select(m.User).where(m.User.id == member_id,
           m.User.agency_id == user.agency_id))).scalar_one_or_none()
    if not mem:
        raise HTTPException(404, "Not found")
    if mem.role == "OWNER":
        raise HTTPException(403, "Cannot change the owner's role")
    if body.role in ("ADMIN", "MEMBER", "VIEWER"):
        mem.role = body.role
        await db.commit()
    return {"ok": True, "role": mem.role}


@api.delete("/team/{member_id}")
async def remove_member(member_id: str, user: m.User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    require_admin(user)
    mem = (await db.execute(select(m.User).where(m.User.id == member_id,
           m.User.agency_id == user.agency_id))).scalar_one_or_none()
    if not mem:
        raise HTTPException(404, "Not found")
    if mem.role == "OWNER":
        raise HTTPException(403, "Cannot remove the owner")
    await db.delete(mem)
    await db.commit()
    return {"ok": True}


# ───────────── billing ─────────────
@api.get("/billing")
async def get_billing(user: m.User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    return {"plans": PLANS, "current_plan": agency.plan,
            "status": agency.billing_status,
            "expires_at": agency.plan_expires_at.isoformat() if agency.plan_expires_at else None}


class PlanIn(BaseModel):
    plan: str


@api.post("/billing/change-plan")
async def change_plan(body: PlanIn, user: m.User = Depends(get_current_user),
                      db: AsyncSession = Depends(get_db)):
    require_admin(user)
    if body.plan not in [p["id"] for p in PLANS]:
        raise HTTPException(400, "Invalid plan")
    agency = (await db.execute(select(m.Agency).where(m.Agency.id == user.agency_id))).scalar_one()
    agency.plan = body.plan
    agency.billing_status = "ACTIVE"
    agency.plan_expires_at = now() + timedelta(days=30)
    await db.commit()
    return {"ok": True, "plan": agency.plan,
            "expires_at": agency.plan_expires_at.isoformat()}


# Agency-level Meta app webhook (one per agency; routes to clients by account id)
@api.get("/webhooks/meta/{token}")
async def meta_webhook_verify(token: str):
    return {"status": "verified", "hub_challenge": "echo"}


@api.post("/webhooks/meta/{token}")
async def meta_webhook_receive(token: str, db: AsyncSession = Depends(get_db)):
    agency = (await db.execute(select(m.Agency).where(
        m.Agency.webhook_verify_token == token))).scalar_one_or_none()
    if agency:
        c = (await db.execute(select(m.Client).where(m.Client.agency_id == agency.id).limit(1))).scalar_one_or_none()
        if c:
            db.add(m.LiveEvent(client_id=c.id, type="WA_MSG",
                               description="Meta webhook event received (routed by account id)"))
            await db.commit()
    return {"received": True}


app.include_router(api)
