import React, { useEffect, useState } from "react";
import { Copy, UserPlus, Trash2, Check, Crown, Info, Shield } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Button, Modal, Input } from "../components/ui";
import { inr } from "../lib/utils";

const ROLE_TONE = { OWNER: "positive", ADMIN: "info", MEMBER: "neutral", VIEWER: "neutral" };

function Profile() {
  const { user } = useApp();
  const [a, setA] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.get("/agency").then(({ data }) => setA(data)); }, []);
  const save = async () => {
    setSaving(true);
    try { await api.put("/agency", { name: a.name, primary_color: a.primary_color });
      toast.success("Agency profile saved"); } catch (e) {
      toast.error(e.response?.data?.detail || "Failed"); } finally { setSaving(false); }
  };
  if (!a) return <Skeleton h={260} />;
  return (
    <Card style={{ maxWidth: 520 }}>
      <Input label="Agency name" value={a.name} testid="agency-name" onChange={(e) => setA({ ...a, name: e.target.value })} />
      <div style={{ marginBottom: 14 }}>
        <div className="label-caps" style={{ marginBottom: 6 }}>Brand color (client portals)</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input type="color" value={a.primary_color} onChange={(e) => setA({ ...a, primary_color: e.target.value })}
            style={{ width: 46, height: 38, border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", background: "none" }} />
          <span className="font-data" style={{ fontSize: 13, color: "var(--text-secondary)" }}>{a.primary_color}</span>
        </div>
      </div>
      <Input label="Your name" defaultValue={user?.name} testid="profile-name" disabled />
      <Input label="Your email" defaultValue={user?.email} disabled />
      <Button onClick={save} loading={saving} data-testid="save-agency">Save</Button>
    </Card>
  );
}

function Team() {
  const { user } = useApp();
  const [team, setTeam] = useState(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "MEMBER" });
  const [invited, setInvited] = useState(null);
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN";

  const load = () => api.get("/team").then(({ data }) => setTeam(data));
  useEffect(() => { load(); }, []);

  const invite = async () => {
    if (!form.name || !form.email) return toast.error("Name and email required");
    try { const { data } = await api.post("/team/invite", form); setInvited(data); load(); }
    catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };
  const changeRole = async (id, role) => { await api.put(`/team/${id}/role`, { role }); toast.success("Role updated"); load(); };
  const remove = async (id) => { if (!window.confirm("Remove this member?")) return;
    await api.delete(`/team/${id}`); toast.success("Removed"); load(); };

  if (!team) return <Skeleton h={260} />;
  return (
    <div style={{ maxWidth: 720 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h3 className="font-display" style={{ fontSize: 16, margin: 0 }}>Team members ({team.length})</h3>
        {canManage && <Button onClick={() => { setForm({ name: "", email: "", role: "MEMBER" }); setInvited(null); setModal(true); }}
          data-testid="invite-member"><UserPlus size={15} /> Invite member</Button>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {team.map((u) => (
          <Card key={u.id} data-testid={`member-${u.id}`} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px" }}>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--brand-primary)",
              display: "grid", placeItems: "center", fontWeight: 600 }}>{u.name[0]}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{u.name} {u.is_you && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>(you)</span>}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{u.email}</div>
            </div>
            {u.role === "OWNER" ? <Badge tone="positive"><Crown size={11} /> OWNER</Badge> :
              canManage ? (
                <select value={u.role} onChange={(e) => changeRole(u.id, e.target.value)} data-testid={`role-${u.id}`}
                  style={{ background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
                    color: "var(--text-primary)", padding: "7px 10px", fontSize: 12.5 }}>
                  {["ADMIN", "MEMBER", "VIEWER"].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              ) : <Badge tone={ROLE_TONE[u.role]}>{u.role}</Badge>}
            {canManage && u.role !== "OWNER" && (
              <button onClick={() => remove(u.id)} data-testid={`remove-${u.id}`} style={{ background: "none", border: "none", color: "var(--red-text)", cursor: "pointer" }}><Trash2 size={15} /></button>
            )}
          </Card>
        ))}
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={invited ? "Member added ✅" : "Invite team member"}>
        {invited ? (
          <div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--green-text)", marginBottom: 14 }}>
              <Check size={18} /> <b>{invited.name}</b> added as {invited.role}</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 8 }}>
              Share these temporary login credentials (email delivery is mocked):</div>
            <div style={{ background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
              padding: 14, fontSize: 13, fontFamily: "var(--font-data)" }}>
              <div>email: {invited.email}</div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>password: {invited.temp_password}</span>
                <button onClick={() => { navigator.clipboard.writeText(invited.temp_password); toast.success("Copied"); }}
                  style={{ background: "none", border: "none", color: "var(--brand-accent)", cursor: "pointer" }}><Copy size={14} /></button>
              </div>
            </div>
            <Button onClick={() => setModal(false)} style={{ width: "100%", marginTop: 16 }}>Done</Button>
          </div>
        ) : (
          <>
            <Input label="Name" value={form.name} testid="invite-name" onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Email" type="email" value={form.email} testid="invite-email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <div style={{ marginBottom: 16 }}>
              <div className="label-caps" style={{ marginBottom: 8 }}>Role</div>
              <div style={{ display: "flex", gap: 8 }}>
                {["ADMIN", "MEMBER", "VIEWER"].map((r) => (
                  <button key={r} onClick={() => setForm({ ...form, role: r })} data-testid={`invite-role-${r}`}
                    style={{ flex: 1, padding: "9px", borderRadius: "var(--radius-md)", fontSize: 12.5, cursor: "pointer",
                      background: form.role === r ? "var(--brand-primary)" : "var(--bg-base)",
                      color: form.role === r ? "#fff" : "var(--text-secondary)",
                      border: `1px solid ${form.role === r ? "var(--brand-primary)" : "var(--border-default)"}` }}>{r}</button>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 8, display: "flex", gap: 5 }}>
                <Shield size={12} style={{ marginTop: 1 }} /> ADMIN: manage clients & team · MEMBER: manage clients · VIEWER: read-only
              </div>
            </div>
            <Button onClick={invite} data-testid="send-invite" style={{ width: "100%" }}>Send invite</Button>
          </>
        )}
      </Modal>
    </div>
  );
}

function Billing() {
  const { user } = useApp();
  const [b, setB] = useState(null);
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN";
  const load = () => api.get("/billing").then(({ data }) => setB(data));
  useEffect(() => { load(); }, []);
  const change = async (plan) => {
    try { await api.post("/billing/change-plan", { plan }); toast.success("Plan updated · renews in 30 days"); load(); }
    catch (e) { toast.error(e.response?.data?.detail || "Failed"); }
  };
  if (!b) return <Skeleton h={260} />;
  const exp = b.expires_at ? new Date(b.expires_at) : null;
  const daysLeft = exp ? Math.ceil((exp - new Date()) / 86400000) : null;
  const statusTone = { ACTIVE: "positive", TRIAL: "info", PAST_DUE: "negative", CANCELED: "neutral" };

  return (
    <div style={{ maxWidth: 860 }}>
      <Card style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="label-caps" style={{ marginBottom: 4 }}>Current plan</div>
          <div className="font-display" style={{ fontSize: 22, fontWeight: 700 }}>
            {b.plans.find((p) => p.id === b.current_plan)?.name || b.current_plan}</div>
        </div>
        <div style={{ textAlign: "center" }}>
          <Badge tone={statusTone[b.status]} style={{ marginBottom: 6 }}>{b.status}</Badge>
          {exp && <div style={{ fontSize: 12.5, color: daysLeft <= 5 ? "var(--red-text)" : "var(--text-secondary)" }}>
            {daysLeft > 0 ? `Renews in ${daysLeft} days` : "Expired"} · {exp.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>}
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 16 }}>
        {b.plans.map((p) => {
          const current = p.id === b.current_plan;
          return (
            <Card key={p.id} data-testid={`plan-${p.id}`} style={{ borderColor: current ? "var(--brand-primary)" : "var(--border-subtle)",
              boxShadow: current ? "var(--shadow-glow-brand)" : "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 className="font-display" style={{ fontSize: 18, margin: 0 }}>{p.name}</h3>
                {current && <Badge tone="positive">Current</Badge>}
              </div>
              <div className="font-data" style={{ fontSize: 26, fontWeight: 600 }}>{inr(p.price)}<span style={{ fontSize: 13, color: "var(--text-muted)" }}>/mo</span></div>
              <ul style={{ margin: "14px 0", paddingLeft: 18, color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.9 }}>
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              {!current && canManage && (
                <Button onClick={() => change(p.id)} data-testid={`select-plan-${p.id}`} style={{ width: "100%" }}>Switch to {p.name}</Button>
              )}
            </Card>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 16, display: "flex", gap: 6 }}>
        <Info size={13} /> Billing & payment collection are mocked — wire Razorpay/Stripe when you go live.
      </div>
    </div>
  );
}

function Webhooks() {
  const [a, setA] = useState(null);
  useEffect(() => { api.get("/agency").then(({ data }) => setA(data)); }, []);
  if (!a) return <Skeleton h={200} />;
  const copy = (t) => { navigator.clipboard.writeText(t); toast.success("Copied"); };
  return (
    <div style={{ maxWidth: 720 }}>
      <Card style={{ marginBottom: 16 }}>
        <h3 className="font-display" style={{ fontSize: 16, margin: "0 0 6px" }}>Meta App Webhook (Meta · Instagram · Messenger · WhatsApp)</h3>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 16px" }}>
          Register this <b>once</b> in your Meta App. All your clients' Meta/IG/WhatsApp events come here, and Conicorn
          routes each event to the right client by their Account ID (set per-client under each client → Channels).
        </p>
        <div className="label-caps" style={{ marginBottom: 6 }}>Callback URL</div>
        <Row v={a.meta_webhook_url} onCopy={() => copy(a.meta_webhook_url)} testid="meta-webhook-url" />
        <div className="label-caps" style={{ margin: "14px 0 6px" }}>Verify token</div>
        <Row v={a.meta_verify_token} onCopy={() => copy(a.meta_verify_token)} testid="meta-verify-token" />
      </Card>
      <Card style={{ background: "var(--bg-base)" }}>
        <div style={{ display: "flex", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
          <Info size={15} style={{ flexShrink: 0, marginTop: 2, color: "var(--blue-base)" }} />
          <span><b>Shopify & Razorpay</b> are different — each client has their own store/account, so those webhook URLs are
            shown <b>per client</b> (open a client → Channels). Verification is mocked for now.</span>
        </div>
      </Card>
    </div>
  );
}

function Row({ v, onCopy, testid }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <input readOnly value={v} data-testid={testid} style={{ flex: 1, background: "var(--bg-base)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", color: "var(--text-secondary)",
        padding: "9px 12px", fontSize: 12.5, fontFamily: "var(--font-data)" }} />
      <Button variant="secondary" onClick={onCopy} style={{ padding: "9px 12px" }}><Copy size={15} /></Button>
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState("Profile");
  const tabs = ["Profile", "Team", "Billing", "Webhooks"];
  return (
    <div>
      <PageHeader title="Agency Settings" subtitle="Your agency profile, team, billing & app webhooks" />
      <div style={{ display: "flex", gap: 6, marginBottom: 20, borderBottom: "1px solid var(--border-subtle)" }}>
        {tabs.map((t) => (
          <button key={t} data-testid={`set-tab-${t}`} onClick={() => setTab(t)} style={{ padding: "10px 14px",
            background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 500,
            color: tab === t ? "var(--text-primary)" : "var(--text-secondary)",
            borderBottom: tab === t ? "2px solid var(--brand-primary)" : "2px solid transparent", marginBottom: -1 }}>{t}</button>
        ))}
      </div>
      {tab === "Profile" && <Profile />}
      {tab === "Team" && <Team />}
      {tab === "Billing" && <Billing />}
      {tab === "Webhooks" && <Webhooks />}
    </div>
  );
}
