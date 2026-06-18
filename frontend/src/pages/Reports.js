import React, { useEffect, useState } from "react";
import { Sparkles, Copy, Link2, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Button } from "../components/ui";
import Markdown from "../components/Markdown";
import { inrCompact } from "../lib/utils";

export default function Reports() {
  const { activeClientId, activeClient } = useApp();
  const [data, setData] = useState(null);
  const [active, setActive] = useState(null);
  const [generating, setGenerating] = useState(false);

  const load = () => api.get(`/reports?clientId=${activeClientId}`).then(({ data }) => {
    setData(data);
    setActive(data.reports[0] || null);
  });

  useEffect(() => {
    if (!activeClientId) return;
    setData(null); setActive(null);
    load();
  }, [activeClientId]); // eslint-disable-line

  const generate = async () => {
    setGenerating(true);
    try {
      const { data: rep } = await api.post(`/reports/generate?clientId=${activeClientId}`);
      toast.success("AI report generated");
      await load();
      setActive({ id: rep.id, content: rep.content, status: "DRAFT" });
    } catch { toast.error("Generation failed"); } finally { setGenerating(false); }
  };

  const portalLink = () => {
    const url = `${window.location.origin}/portal/${activeClient?.portal_token}`;
    navigator.clipboard.writeText(url);
    toast.success("Portal link copied");
  };

  const md = active?.content?.markdown || active?.content?.summary || "";

  return (
    <div>
      <PageHeader title="Reports" subtitle={`Weekly strategy reports for ${activeClient?.name || "—"}`}>
        <Button variant="secondary" onClick={portalLink} data-testid="copy-portal"><Link2 size={15} /> Portal link</Button>
        <Button onClick={generate} loading={generating} data-testid="generate-report">
          <Sparkles size={15} /> Generate with AI</Button>
      </PageHeader>

      <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 16 }}>
        <Card style={{ padding: 0, overflow: "hidden", alignSelf: "start" }}>
          <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)",
            fontSize: 13, color: "var(--text-secondary)" }}>{data?.reports?.length || 0} reports</div>
          {!data ? <div style={{ padding: 16 }}><Skeleton h={60} /></div> :
            data.reports.map((r) => (
              <button key={r.id} data-testid={`report-${r.id}`} onClick={() => setActive(r)}
                style={{ width: "100%", textAlign: "left", padding: "14px 16px", border: "none",
                  borderBottom: "1px solid var(--border-subtle)", cursor: "pointer",
                  background: r.id === active?.id ? "var(--bg-overlay)" : "transparent" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 500 }}>{r.date_range}</span>
                  <Badge tone={r.status === "SENT" ? "positive" : "warning"}>{r.status}</Badge>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {r.status === "SENT" ? `${r.open_rate}% open rate` : "Not sent"}</div>
              </button>
            ))}
        </Card>

        <Card data-testid="report-preview">
          {!active ? <div style={{ color: "var(--text-muted)", padding: 20, textAlign: "center" }}>
            Select or generate a report.</div> : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
                {[["ROAS", (active.content?.roas || 0).toFixed(2) + "x"],
                  ["Revenue", inrCompact(active.content?.revenue || 0)],
                  ["Leads", active.content?.leads || 0]].map(([l, v]) => (
                  <div key={l} style={{ background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-md)", padding: "12px 14px" }}>
                    <div className="label-caps" style={{ fontSize: 10, marginBottom: 4 }}>{l}</div>
                    <div className="font-data" style={{ fontSize: 18, fontWeight: 600 }}>{v}</div>
                  </div>
                ))}
              </div>
              {md ? <Markdown text={md} /> : (
                <div style={{ color: "var(--text-secondary)", fontSize: 14 }}>
                  {active.content?.summary || "This report has no detailed content yet. Click 'Generate with AI'."}
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 24, borderTop: "1px solid var(--border-subtle)", paddingTop: 16 }}>
                <Button variant="primary" data-testid="report-send"
                  onClick={() => toast.success("Report queued for delivery (email mocked)")}>
                  <Send size={14} /> Send now</Button>
                <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(md); toast.success("Copied"); }}>
                  <Copy size={14} /> Copy</Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
