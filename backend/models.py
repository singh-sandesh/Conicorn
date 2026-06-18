import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


def uid() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


class Agency(Base):
    __tablename__ = "agencies"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String)
    slug: Mapped[str] = mapped_column(String, unique=True)
    logo_url: Mapped[str | None] = mapped_column(String, nullable=True)
    primary_color: Mapped[str] = mapped_column(String, default="#1F4E8C")
    plan: Mapped[str] = mapped_column(String, default="AGENCY")
    plan_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    billing_status: Mapped[str] = mapped_column(String, default="TRIAL")  # TRIAL | ACTIVE | PAST_DUE | CANCELED
    webhook_verify_token: Mapped[str] = mapped_column(String, default=uid)
    hourly_rate: Mapped[float] = mapped_column(Float, default=2000)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

    users = relationship("User", back_populates="agency")
    clients = relationship("Client", back_populates="agency")


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    agency_id: Mapped[str] = mapped_column(ForeignKey("agencies.id"))
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String, default="OWNER")
    avatar_url: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

    agency = relationship("Agency", back_populates="users")


class Client(Base):
    __tablename__ = "clients"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    agency_id: Mapped[str] = mapped_column(ForeignKey("agencies.id"))
    name: Mapped[str] = mapped_column(String)
    slug: Mapped[str] = mapped_column(String)
    logo_url: Mapped[str | None] = mapped_column(String, nullable=True)
    industry: Mapped[str | None] = mapped_column(String, nullable=True)
    website_url: Mapped[str | None] = mapped_column(String, nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String, nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String, nullable=True)
    portal_token: Mapped[str] = mapped_column(String, unique=True, default=uid)
    health_score: Mapped[int] = mapped_column(Integer, default=75)
    health_trend: Mapped[str] = mapped_column(String, default="STABLE")
    monthly_budget: Mapped[float] = mapped_column(Float, default=500000)
    retainer: Mapped[float] = mapped_column(Float, default=40000)
    color: Mapped[str] = mapped_column(String, default="#6F9CEB")
    stage: Mapped[str] = mapped_column(String, default="ONBOARDING")  # ONBOARDING | ACTIVE | CHURNED
    onboarding_token: Mapped[str] = mapped_column(String, unique=True, default=uid)
    onboarding_status: Mapped[str] = mapped_column(String, default="PENDING")  # PENDING | SENT | SUBMITTED | COMPLETE
    details: Mapped[dict] = mapped_column(JSON, default=dict)  # custom onboarding answers
    notes: Mapped[str] = mapped_column(Text, default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

    agency = relationship("Agency", back_populates="clients")


class BrandVoice(Base):
    __tablename__ = "brand_voices"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), unique=True)
    tone: Mapped[str] = mapped_column(String, default="Friendly, helpful, concise")
    language: Mapped[str] = mapped_column(String, default="Hinglish")
    product_summary: Mapped[str] = mapped_column(Text, default="")
    pricing_info: Mapped[str] = mapped_column(Text, default="")
    faqs: Mapped[str] = mapped_column(Text, default="")
    objections: Mapped[str] = mapped_column(Text, default="")
    shipping_info: Mapped[str] = mapped_column(Text, default="")
    do_not_say: Mapped[str] = mapped_column(Text, default="")
    max_discount: Mapped[int] = mapped_column(Integer, default=10)


class ChannelConnection(Base):
    __tablename__ = "channel_connections"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    channel: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="DISCONNECTED")
    display_name: Mapped[str | None] = mapped_column(String, nullable=True)
    config: Mapped[dict] = mapped_column(JSON, default=dict)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Campaign(Base):
    __tablename__ = "campaigns"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    platform: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="ACTIVE")
    objective: Mapped[str | None] = mapped_column(String, nullable=True)
    budget_daily: Mapped[float] = mapped_column(Float, default=10000)
    spend: Mapped[float] = mapped_column(Float, default=0)
    revenue: Mapped[float] = mapped_column(Float, default=0)
    leads: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class CampaignMetric(Base):
    __tablename__ = "campaign_metrics"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    campaign_id: Mapped[str] = mapped_column(ForeignKey("campaigns.id"))
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    spend: Mapped[float] = mapped_column(Float, default=0)
    revenue: Mapped[float] = mapped_column(Float, default=0)
    leads: Mapped[int] = mapped_column(Integer, default=0)
    impressions: Mapped[int] = mapped_column(Integer, default=0)
    clicks: Mapped[int] = mapped_column(Integer, default=0)


class Lead(Base):
    __tablename__ = "leads"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    name: Mapped[str] = mapped_column(String)
    phone: Mapped[str | None] = mapped_column(String, nullable=True)
    email: Mapped[str | None] = mapped_column(String, nullable=True)
    source_campaign: Mapped[str | None] = mapped_column(String, nullable=True)
    intent: Mapped[str] = mapped_column(String, default="MEDIUM")
    status: Mapped[str] = mapped_column(String, default="NEW")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Conversation(Base):
    __tablename__ = "conversations"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    lead_id: Mapped[str] = mapped_column(ForeignKey("leads.id"))
    channel: Mapped[str] = mapped_column(String, default="WHATSAPP")
    status: Mapped[str] = mapped_column(String, default="OPEN")
    assigned_to_human: Mapped[bool] = mapped_column(Boolean, default=False)
    sentiment: Mapped[str] = mapped_column(String, default="NEUTRAL")
    last_message_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Message(Base):
    __tablename__ = "messages"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    conversation_id: Mapped[str] = mapped_column(ForeignKey("conversations.id"))
    sender: Mapped[str] = mapped_column(String)  # USER, AI, HUMAN
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RecoveryJob(Base):
    __tablename__ = "recovery_jobs"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    lead_name: Mapped[str] = mapped_column(String)
    product: Mapped[str] = mapped_column(String)
    cart_value: Mapped[float] = mapped_column(Float, default=0)
    type: Mapped[str] = mapped_column(String, default="CART")  # CART, DEAD_LEAD, BROWSE
    status: Mapped[str] = mapped_column(String, default="SENT")
    revenue: Mapped[float] = mapped_column(Float, default=0)
    message: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class WeeklyReport(Base):
    __tablename__ = "weekly_reports"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    date_range: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="DRAFT")
    open_rate: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    severity: Mapped[str] = mapped_column(String, default="MEDIUM")  # CRITICAL, HIGH, MEDIUM
    type: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(Text)
    campaign_name: Mapped[str | None] = mapped_column(String, nullable=True)
    resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AlertRule(Base):
    __tablename__ = "alert_rules"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    name: Mapped[str] = mapped_column(String, default="")
    type: Mapped[str] = mapped_column(String)
    scope: Mapped[str] = mapped_column(String, default="All campaigns")
    threshold: Mapped[str] = mapped_column(String)
    notify_via: Mapped[str] = mapped_column(String, default="Email")
    config: Mapped[dict] = mapped_column(JSON, default=dict)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)


class LiveEvent(Base):
    __tablename__ = "live_events"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    type: Mapped[str] = mapped_column(String)
    description: Mapped[str] = mapped_column(String)
    revenue: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AbTest(Base):
    __tablename__ = "ab_tests"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    name: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="RUNNING")
    variant_a: Mapped[dict] = mapped_column(JSON, default=dict)
    variant_b: Mapped[dict] = mapped_column(JSON, default=dict)
    winner: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class CreativeBrief(Base):
    __tablename__ = "creative_briefs"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    objective: Mapped[str] = mapped_column(String)
    angle: Mapped[str] = mapped_column(String, default="")
    status: Mapped[str] = mapped_column(String, default="DRAFT")
    content: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class TimeLog(Base):
    __tablename__ = "time_logs"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    hours: Mapped[float] = mapped_column(Float, default=0)
    category: Mapped[str] = mapped_column(String, default="Optimization")
    notes: Mapped[str] = mapped_column(Text, default="")


class Invoice(Base):
    __tablename__ = "invoices"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    period: Mapped[str] = mapped_column(String)
    retainer: Mapped[float] = mapped_column(Float, default=0)
    perf_bonus: Mapped[float] = mapped_column(Float, default=0)
    total: Mapped[float] = mapped_column(Float, default=0)
    status: Mapped[str] = mapped_column(String, default="DRAFT")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class OnboardingTemplate(Base):
    __tablename__ = "onboarding_templates"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    agency_id: Mapped[str] = mapped_column(ForeignKey("agencies.id"), unique=True)
    welcome_message: Mapped[str] = mapped_column(Text, default="")
    fields: Mapped[list] = mapped_column(JSON, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class OnboardingLog(Base):
    __tablename__ = "onboarding_logs"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"))
    channel: Mapped[str] = mapped_column(String)  # EMAIL | WHATSAPP
    recipient: Mapped[str] = mapped_column(String, default="")
    status: Mapped[str] = mapped_column(String, default="SENT")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
