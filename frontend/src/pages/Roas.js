import React, { useEffect, useState } from "react";
import { LineChart, Line, ResponsiveContainer } from "recharts";
import { TrendingUp, Ban } from "lucide-react";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Reveal, ProfitPulse } from "../components/ui";
import { inrCompact, roasColor } from "../lib/utils";

const RANGES = ["Today", "7 Days", "14 Days", "30 Days"];

function Spark({ data, color }) {
  const d = (data || []).map((v, i) => ({ i, v }));
  return (
    <div style={{ width: 90, height: 32 }}>
      <ResponsiveContainer>
        <LineChart data={d}>
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} isAnimationActive />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Roas() {
  const { activeClientId, activeClient } = useApp();
  const [data, setData] = useState(null);
  const [range, setRange] = useState("7 Days");
  const [tab, setTab] = useState("Campaign");

  useEffect(() => {
    if (!activeClientId) return;
    setData(null);
    api.get(`/roas?clientId=${activeClientId}`).then(({ data }) => setData(data));
  }, [activeClientId]);

  const cols = ["Campaign", "Platform", "Budget", "Spend", "Revenue", "ROAS", "Leads", "CPL", "Trend"];

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, left: "30%", width: "40%", opacity: 0.4 }} />
      <PageHeader title="ROAS Dashboard" subtitle={`Attribution & performance for ${activeClient?.name || "—"}`}>
        <div style={{ display: "flex", gap: 4, background: "var(--bg-surface)", padding: 4,
          borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
          {RANGES.map((r) => (
            <button key={r} data-testid={`range-${r}`} onClick={() => setRange(r)} style={{ padding: "6px 12px",
              fontSize: 12.5, border: "none", borderRadius: "var(--radius-sm)", cursor: "pointer",
              background: range === r ? "var(--bg-elevated)" : "transparent",
              color: range === r ? "var(--text-primary)" : "var(--text-secondary)" }}>{r}</button>
          ))}
        </div>
      </PageHeader>

      <div style={{ display: "flex", gap: 6, marginBottom: 18, borderBottom: "1px solid var(--border-subtle)" }}>
        {["Campaign", "Ad Set", "Creative", "Attribution"].map((t) => (
          <button key={t} data-testid={`tab-${t}`} onClick={() => setTab(t)} style={{ padding: "10px 14px",
            background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 500,
            color: tab === t ? "var(--text-primary)" : "var(--text-secondary)",
            borderBottom: tab === t ? "2px solid var(--brand-primary)" : "2px solid transparent",
            marginBottom: -1 }}>{t}</button>
        ))}
      </div>

      {!data ? <Skeleton h={400} /> : (
        <>
          {(data.recommendations.scale.length > 0 || data.recommendations.kill.length > 0) && (
            <Reveal>
              <div style={{ display: "flex", gap: 12, marginBottom: 18, flexWrap: "wrap" }}>
                {data.recommendations.scale.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--green-bg)",
                    border: "1px solid var(--green-base)", borderRadius: "var(--radius-md)", padding: "8px 14px" }}>
                    <TrendingUp size={15} color="var(--green-text)" />
                    <span style={{ fontSize: 13, color: "var(--green-text)" }}>
                      Scale: {data.recommendations.scale.join(", ")}</span>
                  </div>
                )}
                {data.recommendations.kill.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--red-bg)",
                    border: "1px solid var(--red-base)", borderRadius: "var(--radius-md)", padding: "8px 14px" }}>
                    <Ban size={15} color="var(--red-text)" />
                    <span style={{ fontSize: 13, color: "var(--red-text)" }}>
                      Kill: {data.recommendations.kill.join(", ")}</span>
                  </div>
                )}
              </div>
            </Reveal>
          )}

          <Card style={{ padding: 0, overflow: "hidden" }} data-testid="roas-table">
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
                <thead>
                  <tr style={{ background: "var(--bg-base)" }}>
                    {cols.map((h) => (
                      <th key={h} className="label-caps" style={{ textAlign: ["Campaign", "Platform"].includes(h) ? "left" : "right",
                        padding: "12px 18px", fontWeight: 500, whiteSpace: "nowrap" }}>{h}</th>))}
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => (
                    <tr key={c.id} style={{ borderTop: "1px solid var(--border-subtle)",
                      background: c.roas > 3 ? "rgba(0,201,122,0.04)" : c.roas < 1 ? "rgba(255,59,78,0.04)" : "transparent" }}>
                      <td style={{ padding: "12px 18px", fontSize: 13.5 }}>
                        {c.name}
                        <div style={{ width: 60, marginTop: 4 }}><ProfitPulse roas={c.roas} /></div>
                      </td>
                      <td style={{ padding: "12px 18px" }}><Badge tone="neutral">{c.platform}</Badge></td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.budget)}</td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.spend)}</td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13,
                        color: "var(--green-text)" }}>{inrCompact(c.revenue)}</td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13,
                        fontWeight: 600, color: roasColor(c.roas) }}>{c.roas.toFixed(2)}x</td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{c.leads}</td>
                      <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(c.cpl)}</td>
                      <td style={{ padding: "12px 18px" }}><Spark data={c.spark} color={roasColor(c.roas)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {tab !== "Campaign" && (
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 16, textAlign: "center" }}>
              {tab} view uses the same synced data — full breakdown wires up when channels are connected.
            </p>
          )}
        </>
      )}
    </div>
  );
}
