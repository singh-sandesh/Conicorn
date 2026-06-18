import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { api, SSE_BASE } from "../lib/api";
import { useApp } from "../store";
import { MetricCard, Card, Badge, PageHeader, Skeleton, Reveal } from "../components/ui";
import { inrCompact, roasColor, timeAgo } from "../lib/utils";

const EVENT_META = {
  AD_CLICK: { icon: "🟢", color: "var(--text-primary)" },
  WA_MSG: { icon: "💬", color: "var(--text-primary)" },
  AI_REPLY: { icon: "🤖", color: "var(--brand-accent)" },
  SALE: { icon: "💰", color: "var(--green-text)" },
  CART_ABANDON: { icon: "🛒", color: "var(--amber-text)" },
  RECOVERY_SENT: { icon: "♻️", color: "var(--text-secondary)" },
  RECOVERY_WON: { icon: "✅", color: "var(--green-text)" },
};

function LiveFeed({ clientId }) {
  const [events, setEvents] = useState([]);
  const esRef = useRef(null);
  useEffect(() => {
    setEvents([]);
    const url = `${SSE_BASE}/events/live-feed${clientId ? `?clientId=${clientId}` : ""}`;
    const es = new EventSource(url);
    esRef.current = es;
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data);
        setEvents((prev) => [{ ...ev, _new: true }, ...prev].slice(0, 25));
      } catch {}
    };
    es.onerror = () => { es.close(); };
    return () => es.close();
  }, [clientId]);

  return (
    <Card data-testid="live-feed" style={{ height: 460, display: "flex", flexDirection: "column", padding: 0 }}>
      <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-subtle)",
        display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green-base)",
          boxShadow: "var(--shadow-glow-green)" }} />
        <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Live Feed</h2>
        <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: "auto" }}>real-time</span>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
        {events.length === 0 && <div style={{ padding: 24, color: "var(--text-muted)", fontSize: 13 }}>
          Waiting for events…</div>}
        {events.map((ev) => {
          const meta = EVENT_META[ev.type] || { icon: "•", color: "var(--text-primary)" };
          return (
            <div key={ev.id} className={ev._new ? "row-flash" : ""} style={{ display: "flex",
              alignItems: "center", gap: 12, padding: "10px 20px",
              transition: "background 200ms var(--ease-standard)" }}>
              <span style={{ fontSize: 16 }}>{meta.icon}</span>
              <span style={{ flex: 1, fontSize: 13.5, color: meta.color }}>{ev.description}</span>
              {ev.revenue != null && <span className="font-data" style={{ fontSize: 13,
                color: "var(--green-text)" }}>{inrCompact(ev.revenue)}</span>}
              <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 44, textAlign: "right" }}>
                {timeAgo(ev.time)}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { activeClientId, activeClient } = useApp();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (!activeClientId) return;
    setData(null);
    api.get(`/dashboard/summary?clientId=${activeClientId}`).then(({ data }) => setData(data));
    api.get(`/alerts?clientId=${activeClientId}`).then(({ data }) => setAlerts(data.alerts || []));
  }, [activeClientId]);

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, left: "20%", width: "50%", opacity: 0.5 }} />
      <PageHeader title="Command Center"
        subtitle={`Live revenue overview for ${activeClient?.name || "—"}`} />

      {alerts.length > 0 && (
        <div data-testid="anomaly-banner" onClick={() => nav("/app/alerts")} style={{ cursor: "pointer",
          display: "flex", alignItems: "center", gap: 12, background: "var(--red-bg)",
          border: "1px solid var(--red-base)", borderRadius: "var(--radius-md)", padding: "12px 16px",
          marginBottom: 20, animation: "slidein 240ms var(--ease-out)" }}>
          <style>{`@keyframes slidein { from { opacity:0; transform: translateY(-8px);} }`}</style>
          <AlertTriangle size={18} color="var(--red-text)" />
          <span style={{ fontSize: 14, color: "var(--red-text)", fontWeight: 500 }}>
            {alerts.length} {alerts.length === 1 ? "anomaly" : "anomalies"} detected
          </span>
          <span style={{ marginLeft: "auto", fontSize: 13, color: "var(--text-secondary)" }}>View details →</span>
        </div>
      )}

      {/* Hero metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        {!data ? [0,1,2,3].map((i) => <Skeleton key={i} h={120} />) : (
          <>
            <Reveal><MetricCard testid="metric-spend" label="Today's Spend" value={data.spend}
              format={inrCompact} delta={data.spend_delta} /></Reveal>
            <Reveal delay={60}><MetricCard testid="metric-revenue" label="Today's Revenue" value={data.revenue}
              format={inrCompact} delta={data.revenue_delta} accent="var(--green-text)" /></Reveal>
            <Reveal delay={120}><MetricCard testid="metric-roas" label="Current ROAS" value={data.roas}
              format={(v) => v.toFixed(2) + "x"} accent={roasColor(data.roas)} pulse roas={data.roas} /></Reveal>
            <Reveal delay={180}><MetricCard testid="metric-leads" label="Active Leads" value={data.leads}
              delta={data.leads_delta} accent="var(--brand-accent)" /></Reveal>
          </>
        )}
      </div>

      {/* Live feed + quick stats */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginTop: 16 }}>
        <Reveal><LiveFeed clientId={activeClientId} /></Reveal>
        <Reveal delay={80}>
          <Card style={{ height: 460 }}>
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: "0 0 18px" }}>This Week</h2>
            {!data ? <Skeleton h={200} /> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {[
                  { l: "Recovery rate", v: data.recovery_rate + "%" },
                  { l: "Dead leads revived", v: data.dead_revived },
                  { l: "Revenue recovered", v: inrCompact(data.revenue_recovered), accent: "var(--green-text)" },
                  { l: "Conversations active now", v: data.active_conversations },
                ].map((s) => (
                  <div key={s.l} style={{ display: "flex", justifyContent: "space-between",
                    alignItems: "center", paddingBottom: 14, borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>{s.l}</span>
                    <span className="font-data" style={{ fontSize: 18, fontWeight: 600,
                      color: s.accent || "var(--text-primary)" }}>{s.v}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      {/* Campaign snapshot */}
      <Reveal delay={120}>
        <Card style={{ marginTop: 16, padding: 0 }}>
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border-subtle)" }}>
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Top Campaigns Today</h2>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>{["Campaign", "Platform", "Spend", "Revenue", "ROAS", "Status"].map((h) => (
                <th key={h} className="label-caps" style={{ textAlign: h === "Campaign" || h === "Platform" || h === "Status" ? "left" : "right",
                  padding: "10px 24px", color: "var(--text-muted)", fontWeight: 500 }}>{h}</th>))}</tr>
            </thead>
            <tbody>
              {data?.top_campaigns?.map((c) => (
                <tr key={c.id} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                  <td style={{ padding: "12px 24px", fontSize: 13.5 }}>{c.name}</td>
                  <td style={{ padding: "12px 24px" }}><Badge tone="neutral">{c.platform}</Badge></td>
                  <td className="font-data" style={{ padding: "12px 24px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.spend)}</td>
                  <td className="font-data" style={{ padding: "12px 24px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.revenue)}</td>
                  <td className="font-data" style={{ padding: "12px 24px", textAlign: "right", fontSize: 13,
                    color: roasColor(c.roas) }}>{c.roas.toFixed(2)}x</td>
                  <td style={{ padding: "12px 24px" }}><Badge tone="positive">{c.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </Reveal>
    </div>
  );
}
