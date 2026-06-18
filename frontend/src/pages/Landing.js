import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Zap, MessageSquare, RefreshCw, FileText, Bell, FlaskConical,
  TrendingUp, ShieldCheck, Building2,
} from "lucide-react";
import { Logo, Reveal, ProfitPulse } from "../components/ui";

const FEATURES = [
  { icon: TrendingUp, title: "Full-funnel attribution", desc: "Trace every rupee earned back to the exact ad that earned it — not just leads, actual sales." },
  { icon: MessageSquare, title: "AI conversation engine", desc: "Closes leads on WhatsApp, Instagram & Messenger in your brand's voice, 24/7." },
  { icon: RefreshCw, title: "Cart recovery in 60s", desc: "Abandoned carts get a personalised nudge within a minute — before they forget." },
  { icon: Bell, title: "Budget pacing alerts", desc: "Know before money burns. Anomaly detection flags failing campaigns in real time." },
  { icon: FlaskConical, title: "Creative intelligence", desc: "What to kill, what to scale, and the next brief — generated from your own data." },
  { icon: FileText, title: "Branded weekly reports", desc: "Auto-generated strategy reports, white-labeled per client, delivered Monday morning." },
];

const STATS = [
  { v: "4.2x", l: "Avg blended ROAS" },
  { v: "60s", l: "Cart recovery time" },
  { v: "32%", l: "Dead leads revived" },
  { v: "9 hrs", l: "Saved per client / week" },
];

function MiniMetric({ label, value, roas, accent }) {
  return (
    <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-lg)", padding: "14px 16px", minWidth: 140 }}>
      <div className="label-caps" style={{ fontSize: 9, marginBottom: 6 }}>{label}</div>
      <div className="font-data" style={{ fontSize: 22, fontWeight: 600, color: accent || "var(--text-primary)" }}>{value}</div>
      {roas && <div style={{ marginTop: 8, width: "70%" }}><ProfitPulse roas={roas} /></div>}
    </div>
  );
}

export default function Landing() {
  return (
    <div style={{ background: "var(--bg-base)", overflowX: "hidden" }}>
      {/* Nav */}
      <header style={{ position: "sticky", top: 0, zIndex: 50, backdropFilter: "blur(16px)",
        background: "rgba(5,7,13,0.7)", borderBottom: "1px solid var(--border-subtle)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "16px 24px", display: "flex",
          alignItems: "center", justifyContent: "space-between" }}>
          <Logo size={26} />
          <nav style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <a href="#features" style={{ color: "var(--text-secondary)", fontSize: 14 }}>Features</a>
            <a href="#how" style={{ color: "var(--text-secondary)", fontSize: 14 }}>How it works</a>
            <Link to="/login" style={{ color: "var(--text-secondary)", fontSize: 14 }}>Sign in</Link>
            <Link to="/register" data-testid="nav-get-started" style={{ background: "var(--brand-primary)",
              color: "#fff", padding: "9px 18px", borderRadius: "var(--radius-md)", fontSize: 14,
              fontWeight: 500, boxShadow: "var(--shadow-glow-brand)" }}>Get started</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section style={{ position: "relative", padding: "100px 24px 80px", overflow: "hidden" }}>
        <div className="ambient-glow" style={{ top: "-30%", left: "10%", width: "60%" }} />
        <div className="ambient-glow" style={{ top: "-10%", right: "5%", width: "50%",
          background: "var(--glow-steel)", animationDuration: "20s" }} />
        <div style={{ maxWidth: 1100, margin: "0 auto", position: "relative", zIndex: 1 }}>
          <Reveal>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)", borderRadius: "var(--radius-full)",
              padding: "6px 14px", fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 28 }}>
              <Zap size={13} color="var(--brand-accent)" /> The AI revenue engine for performance marketers
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="font-display" style={{ fontSize: "clamp(40px, 7vw, 76px)", fontWeight: 800,
              lineHeight: 1.05, letterSpacing: "-1.5px", margin: 0, maxWidth: 880 }}>
              Your ads run.<br />
              <span style={{ background: "linear-gradient(90deg,#6F9CEB,#1F4E8C)",
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Conicorn sells.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p style={{ fontSize: 19, color: "var(--text-secondary)", maxWidth: 560, marginTop: 24,
              lineHeight: 1.6 }}>
              Conicorn connects every rupee spent on ads to every rupee earned in revenue —
              then automates everything that happens in between.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div style={{ display: "flex", gap: 14, marginTop: 36, flexWrap: "wrap" }}>
              <Link to="/register" data-testid="hero-cta" style={{ background: "var(--brand-primary)",
                color: "#fff", padding: "14px 26px", borderRadius: "var(--radius-md)", fontSize: 15,
                fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 8,
                boxShadow: "var(--shadow-glow-brand)" }}>
                Start free <ArrowRight size={17} />
              </Link>
              <Link to="/login" style={{ background: "transparent", color: "var(--text-primary)",
                padding: "14px 26px", borderRadius: "var(--radius-md)", fontSize: 15, fontWeight: 500,
                border: "1px solid var(--border-default)" }}>View live demo</Link>
            </div>
          </Reveal>

          {/* Floating dashboard mockup */}
          <div style={{ marginTop: 80, position: "relative", height: 360 }}>
            <div className="floating-element floating-element--large" style={{ position: "absolute",
              left: "50%", transform: "translateX(-50%)", width: "min(820px, 100%)" }}>
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-xl)", padding: 24, boxShadow: "var(--shadow-lg)" }}>
                <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                  {["#FF5C6C", "#FFCA50", "#00E887"].map((c) => <span key={c} style={{ width: 10,
                    height: 10, borderRadius: "50%", background: c, opacity: 0.7 }} />)}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
                  <MiniMetric label="Spend Today" value="₹1.26L" />
                  <MiniMetric label="Revenue" value="₹3.25L" accent="var(--green-text)" />
                  <MiniMetric label="ROAS" value="2.58x" roas={2.58} accent="var(--amber-text)" />
                  <MiniMetric label="Active Leads" value="453" accent="var(--brand-accent)" />
                </div>
              </div>
            </div>
            <div className="floating-element floating-element--delayed" style={{ position: "absolute",
              right: "2%", bottom: "-6%", width: 230, zIndex: 2, display: window.innerWidth < 720 ? "none" : "block" }}>
              <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
                borderRadius: "var(--radius-lg)", padding: 16, boxShadow: "var(--shadow-lg)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 16 }}>💰</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--green-text)" }}>Sale recovered</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  Cart abandon → WhatsApp nudge → <b style={{ color: "var(--text-primary)" }}>₹4,999</b> in 58s
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section style={{ borderTop: "1px solid var(--border-subtle)", borderBottom: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px", display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 24 }}>
          {STATS.map((s, i) => (
            <Reveal key={s.l} delay={i * 60} style={{ textAlign: "center" }}>
              <div className="font-data" style={{ fontSize: 34, fontWeight: 600,
                color: "var(--brand-accent)" }}>{s.v}</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>{s.l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" style={{ padding: "90px 24px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <Reveal>
            <h2 className="font-display" style={{ fontSize: "clamp(30px,4vw,44px)", fontWeight: 700,
              letterSpacing: "-1px", margin: 0, maxWidth: 600 }}>
              One engine. The entire revenue funnel.
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 17, marginTop: 16, maxWidth: 520 }}>
              From first click to closed sale to next week's plan — Conicorn handles the whole loop.
            </p>
          </Reveal>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 20, marginTop: 50 }}>
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <Reveal key={f.title} delay={(i % 3) * 60}>
                  <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-lg)", padding: 28, height: "100%" }}>
                    <div style={{ width: 44, height: 44, borderRadius: "var(--radius-md)",
                      background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
                      display: "grid", placeItems: "center", marginBottom: 18 }}>
                      <Icon size={20} color="var(--brand-accent)" />
                    </div>
                    <h3 className="font-display" style={{ fontSize: 18, fontWeight: 600, margin: "0 0 8px" }}>{f.title}</h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: 14, margin: 0, lineHeight: 1.6 }}>{f.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" style={{ padding: "20px 24px 90px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px,1fr))", gap: 20 }}>
            {[
              { n: "01", t: "Connect channels", d: "Plug in Meta, Google, WhatsApp & Shopify in minutes — per client." },
              { n: "02", t: "Set the brand voice", d: "Teach the AI your tone, pricing, FAQs and objections once." },
              { n: "03", t: "Conicorn sells", d: "It attributes, converses, recovers, alerts and reports — automatically." },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 80}>
                <div style={{ padding: 28, border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-lg)", background: "var(--bg-surface)" }}>
                  <div className="font-data" style={{ fontSize: 13, color: "var(--brand-accent)" }}>{s.n}</div>
                  <h3 className="font-display" style={{ fontSize: 20, fontWeight: 600, margin: "12px 0 8px" }}>{s.t}</h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: 14, margin: 0 }}>{s.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: "30px 24px 100px", position: "relative", overflow: "hidden" }}>
        <div className="ambient-glow" style={{ bottom: "-40%", left: "25%", width: "50%" }} />
        <Reveal>
          <div style={{ maxWidth: 760, margin: "0 auto", textAlign: "center", position: "relative",
            zIndex: 1, background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-xl)", padding: "56px 32px", boxShadow: "var(--shadow-lg)" }}>
            <h2 className="font-display" style={{ fontSize: "clamp(28px,4vw,40px)", fontWeight: 700,
              letterSpacing: "-1px", margin: 0 }}>Stop reporting on revenue.<br />Start generating it.</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 17, marginTop: 16 }}>
              Built for agencies running 3–20 brands across Meta & Google.
            </p>
            <Link to="/register" data-testid="footer-cta" style={{ display: "inline-flex", alignItems: "center",
              gap: 8, background: "var(--brand-primary)", color: "#fff", padding: "15px 30px", marginTop: 28,
              borderRadius: "var(--radius-md)", fontSize: 16, fontWeight: 600, boxShadow: "var(--shadow-glow-brand)" }}>
              Get started <ArrowRight size={18} />
            </Link>
            <div style={{ display: "flex", gap: 24, justifyContent: "center", marginTop: 28,
              fontSize: 13, color: "var(--text-muted)", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><ShieldCheck size={14} /> Bank-grade security</span>
              <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Building2 size={14} /> White-label ready</span>
            </div>
          </div>
        </Reveal>
      </section>

      <footer style={{ borderTop: "1px solid var(--border-subtle)", padding: "32px 24px" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", justifyContent: "space-between",
          alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <Logo size={22} />
          <span style={{ color: "var(--text-muted)", fontSize: 13 }}>© 2026 Conicorn. The AI revenue engine.</span>
        </div>
      </footer>
    </div>
  );
}
