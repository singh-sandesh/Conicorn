import React, { useEffect, useState } from "react";
import { AlertTriangle, Bell, Plus, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Button, Modal, Input, Reveal } from "../components/ui";

const SEV = { CRITICAL: "var(--red-base)", HIGH: "var(--amber-base)", MEDIUM: "var(--amber-base)" };
const SEV_TONE = { CRITICAL: "negative", HIGH: "warning", MEDIUM: "warning" };
const NOTIFY = ["In-app", "Email", "WhatsApp"];

function RuleModal({ open, onClose, types, rule, clientId, onSaved }) {
  const blank = { type: "ROAS_DROP", name: "", scope: "All campaigns", campaign_name: "",
    comparator: "below", value: 2, unit: "x", notify_via: ["In-app"], quiet_hours: false, enabled: true };
  const [f, setF] = useState(blank);

  useEffect(() => {
    if (rule) {
      const cfg = rule.config || {};
      setF({ type: rule.type, name: rule.name || "", scope: rule.scope || "All campaigns",
        campaign_name: cfg.campaign_name || "", comparator: cfg.comparator || "above",
        value: cfg.value ?? 0, unit: cfg.unit || "", notify_via: cfg.notify_via || ["In-app"],
        quiet_hours: cfg.quiet_hours || false, enabled: rule.enabled });
    } else setF(blank);
  }, [rule, open]); // eslint-disable-line

  const pickType = (t) => {
    const meta = types.find((x) => x.value === t);
    setF({ ...f, type: t, comparator: meta?.comparator || "above", unit: meta?.unit || "", value: meta?.default ?? 0 });
  };
  const toggleNotify = (n) => setF({ ...f,
    notify_via: f.notify_via.includes(n) ? f.notify_via.filter((x) => x !== n) : [...f.notify_via, n] });

  const save = async () => {
    const payload = { clientId, ...f, value: Number(f.value),
      scope: f.campaign_name ? "Specific campaign" : "All campaigns" };
    try {
      if (rule) await api.put(`/alert-rules/${rule.id}`, payload);
      else await api.post("/alert-rules", payload);
      toast.success(rule ? "Alert updated" : "Alert created");
      onSaved(); onClose();
    } catch { toast.error("Failed to save"); }
  };

  return (
    <Modal open={open} onClose={onClose} title={rule ? "Edit Alert" : "Create Alert"} width={540}>
      <div className="label-caps" style={{ marginBottom: 8 }}>Alert type</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {types.map((t) => (
          <button key={t.value} data-testid={`atype-${t.value}`} onClick={() => pickType(t.value)} style={{ padding: "7px 12px",
            borderRadius: "var(--radius-md)", fontSize: 12.5, cursor: "pointer",
            background: f.type === t.value ? "var(--brand-primary)" : "var(--bg-base)",
            color: f.type === t.value ? "#fff" : "var(--text-secondary)",
            border: `1px solid ${f.type === t.value ? "var(--brand-primary)" : "var(--border-default)"}` }}>{t.label}</button>
        ))}
      </div>

      <div style={{ background: "var(--bg-base)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)",
        padding: 16, marginBottom: 16 }}>
        <div className="label-caps" style={{ marginBottom: 8 }}>Trigger when value is</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select value={f.comparator} onChange={(e) => setF({ ...f, comparator: e.target.value })}
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
              color: "var(--text-primary)", padding: "9px 12px", fontSize: 13 }}>
            <option value="above">above</option><option value="below">below</option>
          </select>
          <input type="number" value={f.value} data-testid="alert-value" onChange={(e) => setF({ ...f, value: e.target.value })}
            style={{ width: 110, background: "var(--bg-surface)", border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-md)", color: "var(--text-primary)", padding: "9px 12px", fontSize: 13 }} />
          <input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="unit"
            style={{ width: 70, background: "var(--bg-surface)", border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-md)", color: "var(--text-secondary)", padding: "9px 12px", fontSize: 13 }} />
        </div>
      </div>

      <Input label="Applies to (campaign name, blank = all campaigns)" value={f.campaign_name}
        onChange={(e) => setF({ ...f, campaign_name: e.target.value })} placeholder="All campaigns" />

      <div className="label-caps" style={{ marginBottom: 8 }}>Notify via</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {NOTIFY.map((n) => (
          <button key={n} onClick={() => toggleNotify(n)} style={{ padding: "7px 14px", borderRadius: "var(--radius-full)",
            fontSize: 12.5, cursor: "pointer",
            background: f.notify_via.includes(n) ? "var(--blue-bg)" : "var(--bg-base)",
            color: f.notify_via.includes(n) ? "var(--blue-base)" : "var(--text-secondary)",
            border: `1px solid ${f.notify_via.includes(n) ? "var(--blue-base)" : "var(--border-default)"}` }}>{n}</button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        {[["quiet_hours", "Quiet hours (10pm–8am)"], ["enabled", "Active"]].map(([k, lbl]) => (
          <label key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
            <span onClick={() => setF({ ...f, [k]: !f[k] })} style={{ width: 38, height: 22, borderRadius: 11,
              background: f[k] ? "var(--brand-primary)" : "var(--border-default)", position: "relative", transition: "background 160ms" }}>
              <span style={{ position: "absolute", top: 2, left: f[k] ? 18 : 2, width: 18, height: 18, borderRadius: "50%",
                background: "#fff", transition: "left 160ms var(--ease-standard)" }} /></span>
            {lbl}
          </label>
        ))}
      </div>

      <Button onClick={save} data-testid="save-rule" style={{ width: "100%" }}>{rule ? "Save changes" : "Create alert"}</Button>
    </Modal>
  );
}

export default function Alerts() {
  const { activeClientId, activeClient } = useApp();
  const [data, setData] = useState(null);
  const [types, setTypes] = useState([]);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => api.get(`/alerts?clientId=${activeClientId}`).then(({ data }) => setData(data));
  useEffect(() => {
    if (!activeClientId) return;
    setData(null); load();
    api.get("/alert-types").then(({ data }) => setTypes(data.types));
  }, [activeClientId]); // eslint-disable-line

  const resolve = async (id) => { await api.post(`/alerts/${id}/resolve`); toast.success("Resolved"); load(); };
  const toggle = async (id) => { await api.post(`/alert-rules/${id}/toggle`); load(); };
  const del = async (id) => {
    if (!window.confirm("Delete this alert rule? This can't be undone.")) return;
    await api.delete(`/alert-rules/${id}`); toast.success("Deleted"); load();
  };
  const openNew = () => { setEditing(null); setModal(true); };
  const openEdit = (r) => { setEditing(r); setModal(true); };

  return (
    <div>
      <PageHeader title="Alerts" subtitle={`Custom alerts & anomaly detection for ${activeClient?.name || "—"}`}>
        <Button onClick={openNew} data-testid="create-alert"><Plus size={15} /> Create Alert</Button>
      </PageHeader>

      <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: "0 0 14px" }}>Active Anomalies</h2>
      {!data ? <Skeleton h={100} /> : data.alerts.length === 0 ? (
        <Card style={{ textAlign: "center", color: "var(--text-muted)", padding: 32, marginBottom: 32 }}>
          <Bell size={26} style={{ marginBottom: 8, opacity: 0.4 }} /><div>All clear — no anomalies right now.</div>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 32 }}>
          {data.alerts.map((a, i) => (
            <Reveal key={a.id} delay={i * 50}>
              <Card style={{ borderColor: SEV[a.severity], display: "flex", alignItems: "center", gap: 16 }}>
                <AlertTriangle size={20} color={SEV[a.severity]} style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <Badge tone={SEV_TONE[a.severity]}>{a.severity}</Badge>
                    {a.campaign_name && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{a.campaign_name}</span>}
                  </div>
                  <div style={{ fontSize: 14 }}>{a.description}</div>
                </div>
                <Button variant="secondary" data-testid={`resolve-${a.id}`} onClick={() => resolve(a.id)} style={{ fontSize: 12.5, padding: "8px 14px" }}>Dismiss</Button>
              </Card>
            </Reveal>
          ))}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 0 14px" }}>
        <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Your Alert Rules</h2>
        <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Nothing runs unless you switch it on</span>
      </div>
      {!data ? <Skeleton h={120} /> : data.rules.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 36 }}>
          <div style={{ color: "var(--text-secondary)", marginBottom: 14 }}>No alert rules yet. Create your first one — pick any metric, set a threshold, choose how to get notified.</div>
          <Button onClick={openNew} data-testid="create-alert-empty"><Plus size={15} /> Create Alert</Button>
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {data.rules.map((r) => (
            <Card key={r.id} data-testid={`rule-${r.id}`} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px" }}>
              <span onClick={() => toggle(r.id)} data-testid={`toggle-${r.id}`} style={{ width: 40, height: 23, borderRadius: 12, cursor: "pointer", flexShrink: 0,
                background: r.enabled ? "var(--green-base)" : "var(--border-default)", position: "relative", transition: "background 200ms" }}>
                <span style={{ position: "absolute", top: 2.5, left: r.enabled ? 19 : 2.5, width: 18, height: 18, borderRadius: "50%",
                  background: "#fff", transition: "left 200ms var(--ease-standard)" }} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{r.name || r.threshold}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{r.scope} · notify: {r.notify_via}</div>
              </div>
              <Badge tone={r.enabled ? "positive" : "neutral"}>{r.enabled ? "Active" : "Off"}</Badge>
              <button onClick={() => openEdit(r)} data-testid={`edit-rule-${r.id}`} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}><Pencil size={15} /></button>
              <button onClick={() => del(r.id)} data-testid={`delete-rule-${r.id}`} style={{ background: "none", border: "none", color: "var(--red-text)", cursor: "pointer" }}><Trash2 size={15} /></button>
            </Card>
          ))}
        </div>
      )}

      <RuleModal open={modal} onClose={() => setModal(false)} types={types} rule={editing}
        clientId={activeClientId} onSaved={load} />
    </div>
  );
}
