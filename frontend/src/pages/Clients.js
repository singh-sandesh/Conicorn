import React, { useEffect, useState } from "react";
import { Plus, Copy, RefreshCw, X, Pencil, Link2, Webhook, CheckCircle2, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Button, Modal, Input, Textarea, ProfitPulse, Reveal, Skeleton } from "../components/ui";
import { ClientChannels, ClientBrandVoice, ClientCampaigns } from "../components/ClientSetup";
import { inrCompact, roasColor, healthColor } from "../lib/utils";

const STAGES = [
  { key: "ONBOARDING", label: "Onboarding", tone: "warning" },
  { key: "ACTIVE", label: "Active", tone: "positive" },
  { key: "CHURNED", label: "Churned", tone: "negative" },
];
const ONB_TONE = { PENDING: "neutral", SENT: "info", SUBMITTED: "warning", COMPLETE: "positive" };

function AddClientModal({ open, onClose, onCreated }) {
  const empty = { name: "", industry: "", website_url: "", contact_email: "", contact_phone: "",
    monthly_budget: 500000, retainer: 40000, notes: "" };
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async () => {
    if (!form.name) return toast.error("Brand name required");
    setSaving(true);
    try {
      const { data } = await api.post("/clients", { ...form,
        monthly_budget: Number(form.monthly_budget), retainer: Number(form.retainer) });
      setLink(data.onboarding_link);
      onCreated();
    } catch { toast.error("Failed to create"); } finally { setSaving(false); }
  };

  const close = () => { setForm(empty); setLink(null); onClose(); };

  return (
    <Modal open={open} onClose={close} title={link ? "Client added to pipeline 🎉" : "Add Client"} width={560}>
      {link ? (
        <div>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "var(--green-bg)",
            border: "1px solid var(--green-base)", borderRadius: "var(--radius-md)", padding: 14, marginBottom: 18 }}>
            <CheckCircle2 size={18} color="var(--green-text)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13.5, color: "var(--text-primary)" }}>
              Onboarding automation fired — the form was <b>sent via email + WhatsApp</b>. Share this link too:
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
            <input readOnly value={link} data-testid="onboarding-link" style={{ flex: 1, background: "var(--bg-base)",
              border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", color: "var(--text-secondary)",
              padding: "10px 14px", fontSize: 12.5 }} />
            <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(link); toast.success("Copied"); }}>
              <Copy size={15} /></Button>
          </div>
          <Button onClick={close} style={{ width: "100%" }}>Done</Button>
        </div>
      ) : (
        <>
          <Input label="Brand name" value={form.name} testid="client-name" onChange={set("name")} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Input label="Industry" value={form.industry} testid="client-industry" onChange={set("industry")} placeholder="D2C Skincare…" />
            <Input label="Website" value={form.website_url} onChange={set("website_url")} placeholder="https://" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Input label="Contact email" type="email" value={form.contact_email} testid="client-email" onChange={set("contact_email")} placeholder="founder@brand.com" />
            <Input label="WhatsApp / phone" value={form.contact_phone} onChange={set("contact_phone")} placeholder="+91…" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Input label="Monthly budget (₹)" type="number" value={form.monthly_budget} onChange={set("monthly_budget")} />
            <Input label="Retainer (₹)" type="number" value={form.retainer} onChange={set("retainer")} />
          </div>
          <Textarea label="Internal notes" value={form.notes} onChange={set("notes")} rows={2} />
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 14 }}>
            On create, the client enters <b>Onboarding</b> and your onboarding form is auto-sent (email + WhatsApp).
            Edit the form anytime in Settings → Onboarding.
          </div>
          <Button onClick={create} loading={saving} data-testid="save-client" style={{ width: "100%" }}>
            Add to pipeline & send onboarding</Button>
        </>
      )}
    </Modal>
  );
}

function ClientDrawer({ clientId, onClose, onChanged }) {
  const [c, setC] = useState(null);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({});
  const [dtab, setDtab] = useState("Overview");
  const load = () => api.get(`/clients/${clientId}`).then(({ data }) => { setC(data); setForm(data); });
  useEffect(() => { if (clientId) { setC(null); setEdit(false); load(); } }, [clientId]); // eslint-disable-line

  const save = async () => {
    await api.put(`/clients/${clientId}`, {
      name: form.name, industry: form.industry, website_url: form.website_url,
      contact_email: form.contact_email, contact_phone: form.contact_phone,
      monthly_budget: Number(form.monthly_budget), retainer: Number(form.retainer), notes: form.notes });
    toast.success("Saved"); setEdit(false); await load(); onChanged();
  };
  const moveStage = async (stage) => {
    await api.put(`/clients/${clientId}`, { stage });
    toast.success(`Moved to ${stage}`); await load(); onChanged();
  };
  const resend = async () => {
    await api.post(`/clients/${clientId}/resend-onboarding`);
    toast.success("Onboarding re-sent (email + WhatsApp)"); await load();
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (!clientId) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)",
      backdropFilter: "blur(3px)", zIndex: 90, display: "flex", justifyContent: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} data-testid="client-drawer" style={{ width: 560, maxWidth: "100%",
        height: "100%", background: "var(--bg-surface)", borderLeft: "1px solid var(--border-default)",
        overflowY: "auto", animation: "slidein 280ms var(--ease-out)" }}>
        <style>{`@keyframes slidein { from { transform: translateX(40px); opacity: 0.6; } }`}</style>
        {!c ? <div style={{ padding: 40, color: "var(--text-muted)" }}>Loading…</div> : (
          <div style={{ padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ width: 44, height: 44, borderRadius: "var(--radius-md)", background: c.color,
                  display: "grid", placeItems: "center", fontWeight: 700, fontSize: 19, color: "#05070D" }}>{c.name[0]}</div>
                <div>
                  <h2 className="font-display" style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{c.name}</h2>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{c.industry || "—"}</div>
                </div>
              </div>
              <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}><X size={20} /></button>
            </div>

            {/* Stage mover */}
            <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
              {STAGES.map((s) => (
                <button key={s.key} data-testid={`stage-${s.key}`} onClick={() => moveStage(s.key)} style={{ flex: 1, padding: "8px",
                  borderRadius: "var(--radius-md)", fontSize: 12.5, fontWeight: 500, cursor: "pointer",
                  background: c.stage === s.key ? "var(--brand-primary)" : "var(--bg-base)",
                  color: c.stage === s.key ? "#fff" : "var(--text-secondary)",
                  border: `1px solid ${c.stage === s.key ? "var(--brand-primary)" : "var(--border-default)"}` }}>{s.label}</button>
              ))}
            </div>

            {/* Drawer tabs */}
            <div style={{ display: "flex", gap: 4, marginBottom: 18, borderBottom: "1px solid var(--border-subtle)" }}>
              {["Overview", "Channels", "Brand Voice", "Campaigns"].map((t) => (
                <button key={t} data-testid={`dtab-${t}`} onClick={() => setDtab(t)} style={{ padding: "8px 12px",
                  background: "none", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500,
                  color: dtab === t ? "var(--text-primary)" : "var(--text-secondary)",
                  borderBottom: dtab === t ? "2px solid var(--brand-primary)" : "2px solid transparent", marginBottom: -1 }}>{t}</button>
              ))}
            </div>

            {dtab === "Overview" && (<>
            {/* Onboarding status */}
            <Card style={{ marginBottom: 16, background: "var(--bg-base)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Onboarding</span>
                <Badge tone={ONB_TONE[c.onboarding_status]}>{c.onboarding_status}</Badge>
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <input readOnly value={c.onboarding_link} style={{ flex: 1, background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", color: "var(--text-secondary)",
                  padding: "8px 12px", fontSize: 12 }} />
                <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(c.onboarding_link); toast.success("Copied"); }} style={{ padding: "8px 12px" }}><Link2 size={14} /></Button>
                <Button variant="secondary" data-testid="resend-onboarding" onClick={resend} style={{ padding: "8px 12px" }}><RefreshCw size={14} /></Button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {c.onboarding_logs?.slice(0, 4).map((l, i) => (
                  <span key={i} style={{ fontSize: 11, color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {l.channel === "EMAIL" ? <Mail size={11} /> : <MessageCircle size={11} />} {l.recipient}</span>
                ))}
              </div>
            </Card>

            {/* Details edit */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 className="font-display" style={{ fontSize: 15, margin: 0 }}>Details</h3>
              {!edit ? <Button variant="secondary" data-testid="edit-client" onClick={() => setEdit(true)} style={{ padding: "6px 12px", fontSize: 12.5 }}><Pencil size={13} /> Edit</Button>
                : <Button data-testid="save-client-edit" onClick={save} style={{ padding: "6px 12px", fontSize: 12.5 }}>Save</Button>}
            </div>
            {edit ? (
              <>
                <Input label="Name" value={form.name} onChange={set("name")} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Input label="Industry" value={form.industry || ""} onChange={set("industry")} />
                  <Input label="Website" value={form.website_url || ""} onChange={set("website_url")} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Input label="Email" value={form.contact_email || ""} onChange={set("contact_email")} />
                  <Input label="Phone" value={form.contact_phone || ""} onChange={set("contact_phone")} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Input label="Monthly budget" type="number" value={form.monthly_budget} onChange={set("monthly_budget")} />
                  <Input label="Retainer" type="number" value={form.retainer} onChange={set("retainer")} />
                </div>
                <Textarea label="Notes" value={form.notes || ""} onChange={set("notes")} rows={2} />
              </>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
                {[["Email", c.contact_email], ["Phone", c.contact_phone], ["Website", c.website_url],
                  ["Monthly budget", inrCompact(c.monthly_budget)], ["Retainer", inrCompact(c.retainer)],
                  ["ROAS", (c.roas || 0).toFixed(2) + "x"]].map(([k, v]) => (
                  <div key={k}><div className="label-caps" style={{ fontSize: 10, marginBottom: 2 }}>{k}</div>
                    <div style={{ fontSize: 13, color: "var(--text-primary)", wordBreak: "break-word" }}>{v || "—"}</div></div>
                ))}
              </div>
            )}

            {/* Onboarding answers */}
            {c.details && Object.keys(c.details).length > 0 && (
              <Card style={{ marginTop: 8, marginBottom: 16, background: "var(--bg-base)" }}>
                <h3 className="font-display" style={{ fontSize: 14, margin: "0 0 12px" }}>Submitted onboarding answers</h3>
                {Object.entries(c.details).map(([k, v]) => (
                  <div key={k} style={{ marginBottom: 8 }}>
                    <div className="label-caps" style={{ fontSize: 10 }}>{k}</div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{String(v)}</div>
                  </div>
                ))}
              </Card>
            )}
            </>)}

            {dtab === "Channels" && <ClientChannels clientId={clientId} />}
            {dtab === "Brand Voice" && <ClientBrandVoice clientId={clientId} />}
            {dtab === "Campaigns" && <ClientCampaigns campaigns={c.campaign_list} />}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Clients() {
  const { loadClients, selectClient } = useApp();
  const [clients, setClients] = useState(null);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(null);

  const load = () => api.get("/clients").then(({ data }) => setClients(data));
  useEffect(() => { load(); }, []);

  const refresh = () => { load(); loadClients(); };

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, left: "30%", width: "40%", opacity: 0.4 }} />
      <PageHeader title="Clients" subtitle="Your pipeline — onboarding to active">
        <Button onClick={() => setModal(true)} data-testid="add-client"><Plus size={15} /> Add Client</Button>
      </PageHeader>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, alignItems: "start" }}>
        {STAGES.map((s) => {
          const list = (clients || []).filter((c) => (c.stage || "ACTIVE") === s.key);
          return (
            <div key={s.key} data-testid={`column-${s.key}`}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <Badge tone={s.tone}>{s.label}</Badge>
                <span className="font-data" style={{ fontSize: 12, color: "var(--text-muted)" }}>{clients ? list.length : "·"}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {!clients && [0, 1].map((i) => <Skeleton key={i} h={92} />)}
                {clients && list.length === 0 && <div style={{ border: "1px dashed var(--border-subtle)",
                  borderRadius: "var(--radius-lg)", padding: 20, textAlign: "center", color: "var(--text-muted)", fontSize: 12.5 }}>
                  No clients here</div>}
                {list.map((c, i) => (
                  <Reveal key={c.id} delay={i * 40}>
                    <Card interactive data-testid={`client-card-${c.slug}`} onClick={() => setDrawer(c.id)} style={{ padding: 16 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                        <div style={{ width: 34, height: 34, borderRadius: "var(--radius-md)", background: c.color,
                          display: "grid", placeItems: "center", fontSize: 15, fontWeight: 700, color: "#05070D" }}>{c.name[0]}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{c.industry || "—"}</div>
                        </div>
                      </div>
                      {s.key === "ONBOARDING" ? (
                        <Badge tone={ONB_TONE[c.onboarding_status]} style={{ fontSize: 9 }}>Onboarding: {c.onboarding_status}</Badge>
                      ) : (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="font-data" style={{ fontSize: 13, color: roasColor(c.roas || 0) }}>{(c.roas || 0).toFixed(2)}x</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                            <span style={{ width: 7, height: 7, borderRadius: "50%", background: healthColor(c.health_score) }} />
                            <span className="font-data" style={{ fontSize: 12, color: "var(--text-muted)" }}>{c.health_score}</span>
                          </div>
                        </div>
                      )}
                    </Card>
                  </Reveal>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <AddClientModal open={modal} onClose={() => setModal(false)} onCreated={refresh} />
      {drawer && <ClientDrawer clientId={drawer} onClose={() => setDrawer(null)} onChanged={refresh} />}
    </div>
  );
}
