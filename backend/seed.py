import asyncio
import random
from datetime import timedelta

from database import engine, SessionLocal, Base
import models as m
from models import now
from auth import hash_password
from onboarding_defaults import DEFAULT_FIELDS, DEFAULT_WELCOME


CLIENTS = [
    ("Maison Lumière", "maison-lumiere", "Jewelry", 78, "RISING", 850000, 75000, "#6F9CEB"),
    ("Verdant Skincare", "verdant-skincare", "Skincare", 64, "STABLE", 620000, 55000, "#00C97A"),
    ("Stride Athletics", "stride-athletics", "Apparel", 41, "DECLINING", 1100000, 90000, "#FFB020"),
    ("Kettle & Co.", "kettle-and-co", "Food & Bev", 88, "RISING", 430000, 45000, "#3B9EFF"),
    ("Aether Supplements", "aether-supplements", "Supplements", 56, "STABLE", 700000, 60000, "#FF5C6C"),
]

CAMP_NAMES = [
    ("META", "Prospecting — Broad LAL 3%", "CONVERSIONS"),
    ("META", "Retargeting — ATC 14d", "CONVERSIONS"),
    ("META", "Reels — UGC Hooks", "CONVERSIONS"),
    ("GOOGLE", "PMax — Catalog Sales", "CONVERSIONS"),
    ("GOOGLE", "Search — Brand Defense", "CONVERSIONS"),
    ("META", "Lead Gen — Festive Drop", "LEAD_GENERATION"),
]

LEAD_NAMES = ["Aarav Mehta", "Diya Sharma", "Kabir Singh", "Ananya Reddy", "Vivaan Patel",
              "Isha Nair", "Reyansh Gupta", "Saanvi Iyer", "Arjun Rao", "Myra Kapoor",
              "Aditya Bose", "Kiara Malhotra", "Ishaan Verma", "Aadhya Joshi", "Vihaan Shah"]

PRODUCTS = ["Aurelia Pendant", "Glow Serum 30ml", "Cloud Runner v2", "Cold Brew Kit",
            "Whey Isolate 1kg", "Rose Gold Hoops", "Retinol Night Cream", "Trail Pro Jacket"]

EVENT_TYPES = [
    ("AD_CLICK", "Ad click → conversation started", None),
    ("WA_MSG", "WhatsApp message received", None),
    ("AI_REPLY", "AI responded to lead", None),
    ("SALE", "Sale made", 4999),
    ("CART_ABANDON", "Cart abandoned", 3499),
    ("RECOVERY_SENT", "Recovery message sent", None),
    ("RECOVERY_WON", "Recovery converted", 3499),
]


async def seed():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with SessionLocal() as db:
        agency = m.Agency(name="Northstar Performance", slug="northstar",
                          plan="AGENCY", primary_color="#1F4E8C", hourly_rate=2200,
                          billing_status="ACTIVE", plan_expires_at=now() + timedelta(days=18))
        db.add(agency)
        await db.flush()

        owner = m.User(agency_id=agency.id, email="demo@conicorn.app",
                       password_hash=hash_password("conicorn123"),
                       name="Rohan Kapoor", role="OWNER")
        member = m.User(agency_id=agency.id, email="strategist@conicorn.app",
                        password_hash=hash_password("conicorn123"),
                        name="Tara Menon", role="ADMIN")
        db.add_all([owner, member])
        await db.flush()

        db.add(m.OnboardingTemplate(agency_id=agency.id, welcome_message=DEFAULT_WELCOME,
                                    fields=DEFAULT_FIELDS))

        channels = ["WHATSAPP", "INSTAGRAM", "FACEBOOK_MESSENGER", "META_ADS",
                    "GOOGLE_ADS", "SHOPIFY", "RAZORPAY"]

        for (name, slug, ind, hs, trend, budget, ret, color) in CLIENTS:
            c = m.Client(agency_id=agency.id, name=name, slug=slug, industry=ind,
                         health_score=hs, health_trend=trend, monthly_budget=budget,
                         retainer=ret, color=color, stage="ACTIVE", onboarding_status="COMPLETE",
                         contact_email=f"founder@{slug}.com", contact_phone="+91 98765 43210",
                         website_url=f"https://{slug}.com")
            db.add(c)
            await db.flush()

            db.add(m.BrandVoice(
                client_id=c.id, tone="Warm, premium, never pushy", language="Hinglish",
                product_summary=f"{name} is a premium {ind.lower()} D2C brand loved for quality and fast shipping.",
                pricing_info="Products range from ₹999 to ₹12,999. Free shipping above ₹1499.",
                faqs="Q: Shipping time? A: 3-5 business days pan-India.\nQ: COD? A: Yes, available.",
                objections="Too expensive -> emphasize quality + EMI. Not sure on size -> share size guide.",
                shipping_info="Free shipping above ₹1499. Easy 7-day returns.",
                do_not_say="Never promise next-day delivery. Never badmouth competitors.",
                max_discount=10))

            for ch in channels:
                connected = ch in ["WHATSAPP", "META_ADS", "GOOGLE_ADS", "SHOPIFY"] and hs > 50
                db.add(m.ChannelConnection(
                    client_id=c.id, channel=ch,
                    status="ACTIVE" if connected else "DISCONNECTED",
                    display_name=f"{name} {ch.title()}" if connected else None,
                    last_synced_at=now() if connected else None))

            # campaigns + metrics
            base_roas = {"RISING": 3.6, "STABLE": 2.4, "DECLINING": 0.9}[trend]
            for (plat, cname, obj) in random.sample(CAMP_NAMES, 5):
                daily = round(budget / 30 / 5, -2)
                roas = max(0.4, round(base_roas + random.uniform(-1.2, 1.4), 2))
                spend = round(daily * random.uniform(0.7, 1.3), 0)
                rev = round(spend * roas, 0)
                leads = int(spend / random.uniform(180, 420))
                camp = m.Campaign(client_id=c.id, platform=plat, name=cname, objective=obj,
                                  budget_daily=daily, spend=spend, revenue=rev, leads=leads,
                                  status="ACTIVE")
                db.add(camp)
                await db.flush()
                for d in range(7):
                    f = random.uniform(0.8, 1.2)
                    db.add(m.CampaignMetric(
                        campaign_id=camp.id, date=now() - timedelta(days=6 - d),
                        spend=round(spend * f, 0), revenue=round(rev * f * random.uniform(0.85, 1.15), 0),
                        leads=int(leads * f), impressions=int(spend * 30 * f),
                        clicks=int(spend / 12 * f)))

            # leads + conversations + messages
            for i in range(random.randint(6, 10)):
                ln = random.choice(LEAD_NAMES)
                lead = m.Lead(client_id=c.id, name=ln,
                              phone=f"+9198{random.randint(10000000,99999999)}",
                              email=f"{ln.split()[0].lower()}@gmail.com",
                              source_campaign=random.choice(CAMP_NAMES)[1],
                              intent=random.choice(["LOW", "MEDIUM", "HIGH", "HIGH"]),
                              status=random.choice(["NEW", "CONTACTED", "QUALIFIED", "CONVERTED"]))
                db.add(lead)
                await db.flush()
                conv = m.Conversation(client_id=c.id, lead_id=lead.id,
                                      channel=random.choice(["WHATSAPP", "INSTAGRAM", "FACEBOOK_MESSENGER"]),
                                      status=random.choice(["OPEN", "OPEN", "CLOSED", "HUMAN"]),
                                      assigned_to_human=random.random() < 0.2,
                                      sentiment=random.choice(["POSITIVE", "NEUTRAL", "POSITIVE", "NEGATIVE"]),
                                      last_message_at=now() - timedelta(minutes=random.randint(2, 600)))
                db.add(conv)
                await db.flush()
                prod = random.choice(PRODUCTS)
                thread = [
                    ("USER", f"Hi, is the {prod} available?"),
                    ("AI", f"Hey {ln.split()[0]}! Yes, the {prod} is in stock 🎉 Would you like me to share the details and current offer?"),
                    ("USER", "Yes please, and what's the price?"),
                    ("AI", "It's ₹4,999 with free shipping. We also have an easy 7-day return policy. Shall I help you place the order?"),
                ]
                for si, (sn, bd) in enumerate(thread):
                    db.add(m.Message(conversation_id=conv.id, sender=sn, body=bd,
                                     created_at=conv.last_message_at - timedelta(minutes=(len(thread)-si)*3)))

            # recovery jobs (guarantee at least 3 CART jobs per client)
            rec_types = ["CART", "CART", "CART"] + [random.choice(["CART", "DEAD_LEAD", "BROWSE"])
                                                    for _ in range(random.randint(3, 6))]
            for rtype in rec_types:
                st = random.choice(["SENT", "OPENED", "REPLIED", "CONVERTED", "QUEUED", "FAILED"])
                cv = round(random.uniform(1499, 8999), 0)
                db.add(m.RecoveryJob(
                    client_id=c.id, lead_name=random.choice(LEAD_NAMES),
                    product=random.choice(PRODUCTS), cart_value=cv,
                    type=rtype,
                    status=st, revenue=cv if st == "CONVERTED" else 0,
                    message=f"Hey! You left {random.choice(PRODUCTS)} in your cart 👀 Still thinking about it? Here's 10% off, valid 2 hours 🎁",
                    created_at=now() - timedelta(hours=random.randint(1, 120))))

            # alerts
            if trend == "DECLINING":
                db.add(m.Alert(client_id=c.id, severity="CRITICAL", type="CTR_DROP",
                               description="Campaign 'Reels — UGC Hooks' CTR dropped 78% in last 45 mins.",
                               campaign_name="Reels — UGC Hooks"))
                db.add(m.Alert(client_id=c.id, severity="HIGH", type="ROAS_DROP",
                               description="Account ROAS fell below 1.0x — burning cash on prospecting.",
                               campaign_name="Prospecting — Broad LAL 3%"))
            if hs < 70:
                db.add(m.Alert(client_id=c.id, severity="MEDIUM", type="PACING_FAST",
                               description="Daily budget pacing 165% — likely to exhaust 3 hrs early.",
                               campaign_name="PMax — Catalog Sales"))
            # guarantee at least one active alert per client for demo richness
            db.add(m.Alert(client_id=c.id, severity="MEDIUM", type="CPM_SPIKE",
                           description="CPM up 38% week-over-week on prospecting — watch frequency.",
                           campaign_name="Prospecting — Broad LAL 3%"))
            for rt, th in [("ROAS_DROP", "ROAS drop below 2.0x"), ("BUDGET_PACING", "Budget pacing above 150%"),
                           ("CPM_SPIKE", "CPM spike above 40%")]:
                db.add(m.AlertRule(client_id=c.id, name=th, type=rt, threshold=th,
                                   notify_via=random.choice(["Email", "WhatsApp"]), enabled=False,
                                   config={"comparator": "below" if rt == "ROAS_DROP" else "above",
                                           "value": 2.0 if rt == "ROAS_DROP" else (150 if rt == "BUDGET_PACING" else 40),
                                           "unit": "x" if rt == "ROAS_DROP" else "%",
                                           "notify_via": ["Email"], "quiet_hours": False}))

            # live events
            for i in range(random.randint(8, 14)):
                et, desc, rev = random.choice(EVENT_TYPES)
                db.add(m.LiveEvent(client_id=c.id, type=et, description=desc,
                                   revenue=rev,
                                   created_at=now() - timedelta(minutes=random.randint(1, 300))))

            # ab tests
            for i in range(2):
                db.add(m.AbTest(client_id=c.id, name=f"Hook test — {random.choice(['Before/After','Founder Story','Price Anchor'])}",
                                status=random.choice(["RUNNING", "COMPLETE"]),
                                variant_a={"label": "Variant A", "roas": round(random.uniform(1.5, 4), 2), "spend": 24000},
                                variant_b={"label": "Variant B", "roas": round(random.uniform(1.5, 4), 2), "spend": 24000},
                                winner=random.choice([None, "A", "B"])))

            # creative briefs
            db.add(m.CreativeBrief(client_id=c.id, objective="Refresh fatigue",
                                   angle="Before/After transformation", status="READY",
                                   content="Hook: 'I almost gave up on my skin...'\nFormat: 9:16 Reel, 18s\nCTA: Shop now, link in bio"))

            # weekly reports
            for w in range(3):
                roas_w = round(base_roas + random.uniform(-0.5, 0.8), 2)
                db.add(m.WeeklyReport(
                    client_id=c.id,
                    date_range=f"{(now()-timedelta(days=(w+1)*7)).strftime('%d %b')} – {(now()-timedelta(days=w*7)).strftime('%d %b')}",
                    status="SENT" if w > 0 else "DRAFT",
                    open_rate=random.randint(40, 95) if w > 0 else 0,
                    content={"summary": f"{name} closed the week at {roas_w}x ROAS.",
                             "roas": roas_w, "revenue": round(budget * roas_w / 4, 0),
                             "leads": random.randint(80, 400)}))

            # time logs + invoices
            for i in range(random.randint(3, 6)):
                db.add(m.TimeLog(client_id=c.id, user_id=owner.id,
                                 date=now() - timedelta(days=random.randint(0, 25)),
                                 hours=round(random.uniform(1, 6), 1),
                                 category=random.choice(["Optimization", "Reporting", "Creative", "Strategy"]),
                                 notes="Campaign optimization & creative review"))
            bonus = round(ret * 0.25 * (base_roas / 3), 0)
            db.add(m.Invoice(client_id=c.id, period=now().strftime("%B %Y"),
                             retainer=ret, perf_bonus=bonus, total=ret + bonus,
                             status=random.choice(["DRAFT", "SENT", "PAID"])))

        await db.commit()
    print("✅ Seed complete. Login: demo@conicorn.app / conicorn123")


if __name__ == "__main__":
    asyncio.run(seed())
