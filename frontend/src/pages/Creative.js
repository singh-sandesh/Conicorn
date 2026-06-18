import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Button, Modal, Reveal } from "../components/ui";
import Markdown from "../components/Markdown";
import { inrCompact, roasColor } from "../lib/utils";

const FATIGUE_TONE = { Fresh: "positive", Fading: "warning", "Refresh now": "negative" };
const OBJECTIVES = ["Scale a winner", "Refresh fatigue", "Test new angle", "Seasonal"];

export default function Creative() {
  const { activeClientId, activeClient } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("Intelligence");
  const [modal, setModal] = useState(false);
  const [obj, setObj] = useState(OBJECTIVES[0]);
  const [gen, setGen] = useState(false);
  const [briefView, setBriefView] = useState(null);

  const load = () => api.get(`/creative?clientId=${activeClientId}`).then(({ data }) => setData(data));
  useEffect(() => { if (activeClientId) { setData(null); load(); } }, [activeClientId]); // eslint-disable-line

  const generate = async () => {
    setGen(true);
    try {
      const { data: b } = await api.post(`/creative/brief`, { objective: obj, clientId: activeClientId });
      toast.success("Brief generated");
      setModal(false); await load(); setTab("Briefs"); setBriefView(b);
    } catch { toast.error("Failed"); } finally { setGen(false); }
  };

  const tabs = ["Intelligence", "Fatigue Heatmap", "Briefs", "A/B Tests"];

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, right: "20%", width: "40%", opacity: 0.4 }} />
      <PageHeader title="Creative Lab" subtitle={`Creative intelligence for ${activeClient?.name || "—"}`}>
        <Button onClick={() => setModal(true)} data-testid="open-brief"><Sparkles size={15} /> Generate Brief</Button>
      </PageHeader>

      <div style={{ display: "flex", gap: 6, marginBottom: 18, borderBottom: "1px solid var(--border-subtle)", flexWrap: "wrap" }}>
        {tabs.map((t) => (
          <button key={t} data-testid={`cr-tab-${t}`} onClick={() => setTab(t)} style={{ padding: "10px 14px",
            background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 500,
            color: tab === t ? "var(--text-primary)" : "var(--text-secondary)",
            borderBottom: tab === t ? "2px solid var(--brand-primary)" : "2px solid transparent", marginBottom: -1 }}>{t}</button>
        ))}
      </div>

      {!data ? <Skeleton h={300} /> : (
        <>
          {tab === "Intelligence" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 16 }}>
              <Reveal><Card><h3 className="font-display" style={{ fontSize: 15, margin: "0 0 12px", color: "var(--green-text)" }}>Top converting patterns</h3>
                <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13.5, lineHeight: 1.9 }}>
                  <li>Before/after format converts 3.2x better</li>
                  <li>UGC hooks in first 2s lift CTR 41%</li>
                  <li>Price-anchored reels beat lifestyle 2.1x</li></ul></Card></Reveal>
              <Reveal delay={60}><Card><h3 className="font-display" style={{ fontSize: 15, margin: "0 0 12px", color: "var(--red-text)" }}>Worst drains</h3>
                <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13.5, lineHeight: 1.9 }}>
                  <li>Lifestyle images with no CTA convert 0.3x</li>
                  <li>Long-form carousels stall after slide 3</li>
                  <li>Stock footage ads fatigue in 6 days</li></ul></Card></Reveal>
              <Reveal delay={120}><Card style={{ background: "var(--bg-elevated)" }}>
                <h3 className="font-display" style={{ fontSize: 15, margin: "0 0 10px" }}>This week's insight</h3>
                <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>
                  {activeClient?.name}'s winning angle is transformation proof. Double down on real customer
                  before/afters and retire the studio lifestyle set.</p></Card></Reveal>
            </div>
          )}

          {tab === "Fatigue Heatmap" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: 16 }}>
              {data.creatives.map((c, i) => (
                <Reveal key={c.id} delay={(i % 4) * 50}>
                  <Card interactive style={{ borderColor: c.fatigue === "Fresh" ? "var(--green-base)" :
                    c.fatigue === "Fading" ? "var(--amber-base)" : "var(--red-base)" }}>
                    <div style={{ height: 90, borderRadius: "var(--radius-md)", background: "var(--bg-elevated)",
                      display: "grid", placeItems: "center", marginBottom: 12, color: "var(--text-muted)", fontSize: 12 }}>
                      Creative preview</div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <Badge tone="neutral">{c.type}</Badge>
                      <Badge tone={FATIGUE_TONE[c.fatigue]}>{c.fatigue}</Badge>
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 6 }}>{c.name}</div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-secondary)" }}>
                      <span>{c.days_running}d running</span>
                      <span className="font-data" style={{ color: roasColor(c.roas) }}>{c.roas.toFixed(2)}x</span>
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          )}

          {tab === "Briefs" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
              {data.briefs.length === 0 && <p style={{ color: "var(--text-muted)" }}>No briefs yet. Generate one.</p>}
              {data.briefs.map((b) => (
                <Card key={b.id} interactive onClick={() => setBriefView(b)} data-testid={`brief-${b.id}`}>
                  <Badge tone="info">{b.status}</Badge>
                  <h3 className="font-display" style={{ fontSize: 16, margin: "10px 0 6px" }}>{b.objective}</h3>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0, overflow: "hidden",
                    display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{b.angle}</p>
                </Card>
              ))}
            </div>
          )}

          {tab === "A/B Tests" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: 16 }}>
              {data.tests.map((t) => (
                <Card key={t.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
                    <h3 className="font-display" style={{ fontSize: 15, margin: 0 }}>{t.name}</h3>
                    <Badge tone={t.status === "COMPLETE" ? "positive" : "warning"}>{t.status}</Badge>
                  </div>
                  {["variant_a", "variant_b"].map((k, i) => {
                    const v = t[k]; const isWin = t.winner === (i === 0 ? "A" : "B");
                    return (
                      <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                        padding: "10px 12px", borderRadius: "var(--radius-md)", marginBottom: 8,
                        background: isWin ? "var(--green-bg)" : "var(--bg-base)",
                        border: `1px solid ${isWin ? "var(--green-base)" : "var(--border-subtle)"}` }}>
                        <span style={{ fontSize: 13 }}>{v.label} {isWin && "🏆"}</span>
                        <span className="font-data" style={{ color: roasColor(v.roas), fontSize: 13 }}>{v.roas}x</span>
                      </div>
                    );
                  })}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Generate Creative Brief">
        <div className="label-caps" style={{ marginBottom: 8 }}>Objective</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
          {OBJECTIVES.map((o) => (
            <button key={o} data-testid={`obj-${o}`} onClick={() => setObj(o)} style={{ padding: "8px 14px",
              borderRadius: "var(--radius-md)", fontSize: 13, cursor: "pointer",
              background: obj === o ? "var(--brand-primary)" : "var(--bg-base)",
              color: obj === o ? "#fff" : "var(--text-secondary)",
              border: `1px solid ${obj === o ? "var(--brand-primary)" : "var(--border-default)"}` }}>{o}</button>
          ))}
        </div>
        <Button onClick={generate} loading={gen} data-testid="gen-brief-submit" style={{ width: "100%" }}>
          <Sparkles size={15} /> Generate with AI</Button>
      </Modal>

      <Modal open={!!briefView} onClose={() => setBriefView(null)} title={briefView?.objective || "Brief"} width={620}>
        {briefView && <Markdown text={briefView.content} />}
      </Modal>
    </div>
  );
}
