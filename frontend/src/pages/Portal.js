import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api";
import { Logo, ProfitPulse } from "../components/ui";
import Markdown from "../components/Markdown";
import { inrCompact, roasColor } from "../lib/utils";

export default function Portal() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    api.get(`/portal/${token}`).then(({ data }) => setData(data)).catch(() => setErr(true));
  }, [token]);

  if (err) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center",
    color: "var(--text-secondary)" }}>Portal not found.</div>;
  if (!data) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center",
    color: "var(--text-secondary)" }}>Loading…</div>;

  const accent = data.client.color;
  const m = data.metrics;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)" }}>
      <div className="ambient-glow" style={{ top: "-20%", left: "20%", width: "60%" }} />
      <header style={{ borderBottom: "1px solid var(--border-subtle)", padding: "18px 24px",
        position: "relative", zIndex: 1 }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: "var(--radius-md)", background: accent,
              display: "grid", placeItems: "center", fontWeight: 700, color: "#05070D" }}>{data.client.name[0]}</div>
            <div><div className="font-display" style={{ fontSize: 18, fontWeight: 700 }}>{data.client.name}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Performance Portal</div></div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-muted)" }}>
            by <Logo size={18} /></div>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "40px 24px", position: "relative", zIndex: 1 }}>
        <h1 className="font-display" style={{ fontSize: "clamp(28px,5vw,44px)", fontWeight: 700,
          letterSpacing: "-1px", margin: "0 0 8px" }}>Your campaigns at a glance</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: 36 }}>Live performance, updated continuously.</p>

        <div className="floating-element" style={{ display: "inline-block", marginBottom: 36 }}>
          <div style={{ background: "var(--bg-surface)", border: `1px solid ${accent}`,
            borderRadius: "var(--radius-xl)", padding: "28px 40px", boxShadow: "var(--shadow-lg)" }}>
            <div className="label-caps" style={{ marginBottom: 8 }}>Blended ROAS</div>
            <div className="font-data" style={{ fontSize: 56, fontWeight: 600, color: roasColor(m.roas) }}>{m.roas.toFixed(2)}x</div>
            <div style={{ width: 120, marginTop: 10 }}><ProfitPulse roas={m.roas} /></div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16, marginBottom: 40 }}>
          {[["Ad Spend", inrCompact(m.spend)], ["Revenue", inrCompact(m.revenue), "var(--green-text)"],
            ["Leads", m.leads]].map(([l, v, c]) => (
            <div key={l} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)", padding: "20px 24px" }}>
              <div className="label-caps" style={{ marginBottom: 8 }}>{l}</div>
              <div className="font-data" style={{ fontSize: 26, fontWeight: 600, color: c || "var(--text-primary)" }}>{v}</div>
            </div>
          ))}
        </div>

        <h2 className="font-display" style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>Campaigns</h2>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-lg)", overflow: "hidden", marginBottom: 40 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr style={{ background: "var(--bg-base)" }}>
              {["Campaign", "Platform", "Spend", "Revenue", "ROAS"].map((h) => (
                <th key={h} className="label-caps" style={{ textAlign: ["Campaign","Platform"].includes(h) ? "left" : "right",
                  padding: "12px 18px", fontWeight: 500 }}>{h}</th>))}</tr></thead>
            <tbody>
              {data.campaigns.map((c, i) => (
                <tr key={i} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                  <td style={{ padding: "12px 18px", fontSize: 13.5 }}>{c.name}</td>
                  <td style={{ padding: "12px 18px", fontSize: 12, color: "var(--text-secondary)" }}>{c.platform}</td>
                  <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.spend)}</td>
                  <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13, color: "var(--green-text)" }}>{inrCompact(c.revenue)}</td>
                  <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13, color: roasColor(c.roas) }}>{c.roas.toFixed(2)}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data.report?.markdown && (
          <>
            <h2 className="font-display" style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>This Week's Report</h2>
            <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)", padding: 28 }}><Markdown text={data.report.markdown} /></div>
          </>
        )}
      </main>
      <footer style={{ borderTop: "1px solid var(--border-subtle)", padding: 24, textAlign: "center",
        color: "var(--text-muted)", fontSize: 12 }}>Powered by {data.agency.name} · Conicorn</footer>
    </div>
  );
}
