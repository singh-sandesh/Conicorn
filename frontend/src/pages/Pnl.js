import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Card, Badge, PageHeader, Skeleton, Reveal } from "../components/ui";
import { inrCompact, inr, healthColor } from "../lib/utils";

export default function Pnl() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/pnl").then(({ data }) => setData(data)); }, []);

  const marginTone = (m) => (m >= 60 ? "positive" : m >= 35 ? "warning" : "negative");

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, left: "25%", width: "45%", opacity: 0.4 }} />
      <PageHeader title="Agency P&L" subtitle="Profitability by client — your agency's own bottom line" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 16, marginBottom: 20 }}>
        {!data ? [0,1,2,3].map((i) => <Skeleton key={i} h={90} />) : (
          [["Total billed", inrCompact(data.total_billed), "var(--green-text)"],
           ["Hours logged", data.total_hours],
           ["Avg effective rate", inr(data.avg_rate) + "/hr"],
           ["Most profitable", data.best_client]].map(([l, v, c], i) => (
            <Reveal key={l} delay={i * 50}><Card>
              <div className="label-caps" style={{ marginBottom: 8 }}>{l}</div>
              <div className="font-data" style={{ fontSize: 22, fontWeight: 600, color: c || "var(--text-primary)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</div>
            </Card></Reveal>
          ))
        )}
      </div>

      {!data ? <Skeleton h={300} /> : (
        <Card style={{ padding: 0, overflow: "hidden" }} data-testid="pnl-table">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
              <thead><tr style={{ background: "var(--bg-base)" }}>
                {["Client", "Retainer", "Perf Bonus", "Total Billed", "Hours", "Eff. Rate", "Margin", "Health"].map((h) => (
                  <th key={h} className="label-caps" style={{ textAlign: h === "Client" ? "left" : "right",
                    padding: "12px 18px", fontWeight: 500, whiteSpace: "nowrap" }}>{h}</th>))}</tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.client} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    <td style={{ padding: "12px 18px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ width: 24, height: 24, borderRadius: 6, background: r.color,
                          display: "grid", placeItems: "center", fontSize: 11, fontWeight: 700, color: "#05070D" }}>{r.client[0]}</span>
                        <span style={{ fontSize: 13.5 }}>{r.client}</span></div>
                    </td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(r.retainer)}</td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inrCompact(r.perf_bonus)}</td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13, fontWeight: 600 }}>{inrCompact(r.total_billed)}</td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{r.hours}</td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inr(r.effective_rate)}</td>
                    <td style={{ padding: "12px 18px", textAlign: "right" }}>
                      <Badge tone={marginTone(r.margin)}>{r.margin}%</Badge></td>
                    <td style={{ padding: "12px 18px", textAlign: "right" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: healthColor(r.health) }} />
                        <span className="font-data" style={{ fontSize: 13 }}>{r.health}</span></span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
