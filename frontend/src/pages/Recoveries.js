import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Modal, Reveal } from "../components/ui";
import { inrCompact, inr } from "../lib/utils";

const STATUS_TONE = {
  CONVERTED: "positive", REPLIED: "info", OPENED: "info", SENT: "neutral",
  QUEUED: "warning", FAILED: "negative",
};
const TYPE_LABEL = { CART: "Cart", DEAD_LEAD: "Dead Lead", BROWSE: "Browse" };

export default function Recoveries() {
  const { activeClientId, activeClient } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("CART");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!activeClientId) return;
    setData(null);
    api.get(`/recoveries?clientId=${activeClientId}`).then(({ data }) => setData(data));
  }, [activeClientId]);

  const jobs = data?.jobs?.filter((j) => j.type === tab) || [];

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, left: "25%", width: "45%", opacity: 0.4 }} />
      <PageHeader title="Recoveries" subtitle={`Cart & lead recovery for ${activeClient?.name || "—"}`} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))", gap: 16, marginBottom: 20 }}>
        {!data ? [0,1,2,3].map((i) => <Skeleton key={i} h={90} />) : (
          [["Sent this week", data.stats.sent], ["Recovery rate", data.stats.rate + "%"],
           ["Revenue recovered", inrCompact(data.stats.recovered), "var(--green-text)"],
           ["Avg response", data.stats.avg_response + " min"]].map(([l, v, c], i) => (
            <Reveal key={l} delay={i * 50}>
              <Card>
                <div className="label-caps" style={{ marginBottom: 8 }}>{l}</div>
                <div className="font-data" style={{ fontSize: 24, fontWeight: 600, color: c || "var(--text-primary)" }}>{v}</div>
              </Card>
            </Reveal>
          ))
        )}
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 16, borderBottom: "1px solid var(--border-subtle)" }}>
        {[["CART", "Cart Abandonment"], ["DEAD_LEAD", "Dead Leads"], ["BROWSE", "Browse Abandon"]].map(([k, l]) => (
          <button key={k} data-testid={`rec-tab-${k}`} onClick={() => setTab(k)} style={{ padding: "10px 14px",
            background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 500,
            color: tab === k ? "var(--text-primary)" : "var(--text-secondary)",
            borderBottom: tab === k ? "2px solid var(--brand-primary)" : "2px solid transparent", marginBottom: -1 }}>{l}</button>
        ))}
      </div>

      {!data ? <Skeleton h={300} /> : (
        <Card style={{ padding: 0, overflow: "hidden" }} data-testid="recovery-table">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
              <thead><tr style={{ background: "var(--bg-base)" }}>
                {["Lead", "Product", "Cart Value", "Status", "Revenue", "When"].map((h) => (
                  <th key={h} className="label-caps" style={{ textAlign: ["Cart Value","Revenue"].includes(h) ? "right" : "left",
                    padding: "12px 18px", fontWeight: 500 }}>{h}</th>))}</tr></thead>
              <tbody>
                {jobs.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: "center",
                  color: "var(--text-muted)" }}>No {TYPE_LABEL[tab]} recoveries yet.</td></tr>}
                {jobs.map((j) => (
                  <tr key={j.id} data-testid={`rec-row-${j.id}`} onClick={() => setSelected(j)} style={{ borderTop: "1px solid var(--border-subtle)",
                    cursor: "pointer" }}>
                    <td style={{ padding: "12px 18px", fontSize: 13.5 }}>{j.lead_name}</td>
                    <td style={{ padding: "12px 18px", fontSize: 13, color: "var(--text-secondary)" }}>{j.product}</td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13 }}>{inr(j.cart_value)}</td>
                    <td style={{ padding: "12px 18px" }}><Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge></td>
                    <td className="font-data" style={{ padding: "12px 18px", textAlign: "right", fontSize: 13,
                      color: j.revenue ? "var(--green-text)" : "var(--text-muted)" }}>{j.revenue ? inr(j.revenue) : "—"}</td>
                    <td style={{ padding: "12px 18px", fontSize: 12, color: "var(--text-muted)" }}>
                      {new Date(j.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Recovery Message">
        {selected && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <Badge tone={STATUS_TONE[selected.status]}>{selected.status}</Badge>
              <Badge tone="neutral">{TYPE_LABEL[selected.type]}</Badge>
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 8 }}>
              {selected.lead_name} · {selected.product} · {inr(selected.cart_value)}</div>
            <div style={{ background: "var(--green-bg)", border: "1px solid var(--green-base)",
              borderRadius: "var(--radius-md)", padding: 14, fontSize: 13.5, color: "var(--text-primary)",
              lineHeight: 1.6 }}>{selected.message}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
