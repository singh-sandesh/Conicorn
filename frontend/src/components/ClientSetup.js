import React, { useEffect, useState } from "react";
import { Plug, Copy, Sparkles, Bot, Info } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { Card, Badge, Button, Modal, Input, Textarea, Skeleton } from "./ui";
import { roasColor } from "../lib/utils";

const CHANNEL_META = {
  WHATSAPP: { name: "WhatsApp Business", fields: ["Phone Number ID", "Access Token", "WABA ID"] },
  INSTAGRAM: { name: "Instagram", fields: ["IG Business Account ID", "Access Token"] },
  FACEBOOK_MESSENGER: { name: "Messenger", fields: ["Page ID", "Access Token"] },
  META_ADS: { name: "Meta Ads", fields: ["Ad Account ID (act_…)", "Access Token"] },
  GOOGLE_ADS: { name: "Google Ads", fields: ["Customer ID", "Developer Token", "Refresh Token"] },
  SHOPIFY: { name: "Shopify", fields: ["Store URL", "Admin API Token", "Webhook Secret"] },
  RAZORPAY: { name: "Razorpay", fields: ["Key ID", "Key Secret", "Webhook Secret"] },
};

const copy = (t) => { navigator.clipboard.writeText(t); toast.success("Copied"); };

function WebhookRow({ ch }) {
  if (ch.webhook_type === "none")
    return <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>No webhook needed (polled via API).</div>;
  const note = ch.webhook_type === "agency_meta"
    ? "Routed via your Agency Meta App webhook — Conicorn matches this client by the Account ID above."
    : "Paste this URL into the channel's dashboard (this client only).";
  return (
    <div>
      <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 5, display: "flex", gap: 5 }}>
        <Info size={11} style={{ marginTop: 1, flexShrink: 0 }} /> {note}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <input readOnly value={ch.webhook_url} style={{ flex: 1, background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", color: "var(--text-muted)",
          padding: "5px 8px", fontSize: 10.5 }} />
        <button onClick={() => copy(ch.webhook_url)} style={{ background: "none", border: "none",
          color: "var(--text-secondary)", cursor: "pointer" }}><Copy size={13} /></button>
      </div>
    </div>
  );
}

export function ClientChannels({ clientId }) {
  const [channels, setChannels] = useState(null);
  const [editing, setEditing] = useState(null);
  const [vals, setVals] = useState({});
  const load = () => api.get(`/clients/${clientId}`).then(({ data }) => setChannels(data.channels));
  useEffect(() => { if (clientId) { setChannels(null); load(); } }, [clientId]); // eslint-disable-line

  const connect = async () => {
    const reqFields = CHANNEL_META[editing.channel].fields;
    if (!vals[reqFields[0]]) return toast.error(`Please enter ${reqFields[0]}`);
    await api.put(`/integrations/${editing.id}`, { status: "ACTIVE",
      display_name: vals[reqFields[0]] || CHANNEL_META[editing.channel].name, config: vals });
    toast.success(`${CHANNEL_META[editing.channel].name} connected for this client`);
    setEditing(null); setVals({}); load();
  };
  const disconnect = async (ch) => {
    await api.put(`/integrations/${ch.id}`, { status: "DISCONNECTED", display_name: null, config: {} });
    toast.success("Disconnected"); load();
  };

  if (!channels) return <Skeleton h={240} />;
  return (
    <>
      <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 14 }}>
        Each client uses their <b>own</b> ad & payment accounts. Enter this client's credentials below. (Mocked — real OAuth later.)
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {channels.map((ch) => {
          const meta = CHANNEL_META[ch.channel] || { name: ch.channel };
          const active = ch.status === "ACTIVE";
          return (
            <Card key={ch.id} data-testid={`client-channel-${ch.channel}`} style={{ padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: active ? 10 : 0 }}>
                <Plug size={15} color="var(--brand-accent)" />
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{meta.name}</span>
                  {ch.display_name && <span style={{ fontSize: 11.5, color: "var(--text-muted)", marginLeft: 8 }}>{ch.display_name}</span>}
                </div>
                <Badge tone={active ? "positive" : "neutral"} style={{ fontSize: 9 }}>{active ? "Connected" : "Off"}</Badge>
                {active
                  ? <Button variant="danger" onClick={() => disconnect(ch)} style={{ fontSize: 11.5, padding: "5px 10px" }}>Disconnect</Button>
                  : <Button variant="secondary" data-testid={`connect-${ch.channel}`} onClick={() => { setEditing(ch); setVals(ch.config || {}); }} style={{ fontSize: 11.5, padding: "5px 10px" }}>Connect</Button>}
              </div>
              {active && <WebhookRow ch={ch} />}
            </Card>
          );
        })}
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)}
        title={editing ? `Connect ${CHANNEL_META[editing.channel].name}` : ""}>
        {editing && (
          <>
            {CHANNEL_META[editing.channel].fields.map((f) => (
              <Input key={f} label={f} testid={`field-${f}`} value={vals[f] || ""}
                onChange={(e) => setVals({ ...vals, [f]: e.target.value })} placeholder={`Enter ${f}`} />
            ))}
            <Button onClick={connect} data-testid="save-connection" style={{ width: "100%", marginTop: 6 }}>Save & connect</Button>
          </>
        )}
      </Modal>
    </>
  );
}

export function ClientBrandVoice({ clientId }) {
  const [bv, setBv] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testMsg, setTestMsg] = useState("Is this in stock?");
  const [reply, setReply] = useState("");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    setBv(null); setReply("");
    api.get(`/brand-voice?clientId=${clientId}`).then(({ data }) => setBv(data.brand_voice));
  }, [clientId]);

  const set = (k) => (e) => setBv({ ...bv, [k]: e.target.value });
  const save = async () => {
    setSaving(true);
    try { await api.put("/brand-voice", { clientId, ...bv, max_discount: Number(bv.max_discount) });
      toast.success("Brand voice saved"); } catch { toast.error("Failed"); } finally { setSaving(false); }
  };
  const test = async () => {
    setTesting(true); setReply("");
    try { const { data } = await api.post("/ai/test", { clientId, message: testMsg }); setReply(data.reply); }
    catch { toast.error("AI test failed"); } finally { setTesting(false); }
  };

  if (!bv) return <Skeleton h={300} />;
  return (
    <div>
      <Input label="Tone" value={bv.tone} onChange={set("tone")} testid="bv-tone" />
      <Input label="Language" value={bv.language} onChange={set("language")} testid="bv-language" />
      <Textarea label="Product summary" value={bv.product_summary} onChange={set("product_summary")} testid="bv-summary" />
      <Textarea label="Pricing info" value={bv.pricing_info} onChange={set("pricing_info")} />
      <Textarea label="FAQs" value={bv.faqs} onChange={set("faqs")} rows={3} />
      <Textarea label="Objection handling" value={bv.objections} onChange={set("objections")} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Input label="Do not say" value={bv.do_not_say} onChange={set("do_not_say")} />
        <Input label="Max discount (%)" type="number" value={bv.max_discount} onChange={set("max_discount")} />
      </div>
      <Button onClick={save} loading={saving} data-testid="save-bv">Save brand voice</Button>

      <Card style={{ marginTop: 18, background: "var(--bg-base)" }}>
        <h3 className="font-display" style={{ fontSize: 14, margin: "0 0 8px", display: "flex", alignItems: "center", gap: 8 }}>
          <Bot size={15} color="var(--brand-accent)" /> Test the AI</h3>
        <Textarea value={testMsg} onChange={(e) => setTestMsg(e.target.value)} rows={2} testid="ai-test-input" />
        <Button onClick={test} loading={testing} data-testid="ai-test-btn" style={{ width: "100%" }}>
          <Sparkles size={14} /> Send test</Button>
        {reply && <div data-testid="ai-test-reply" style={{ marginTop: 14, padding: 12, background: "var(--brand-primary)",
          borderRadius: "var(--radius-md)", fontSize: 13, lineHeight: 1.6, color: "#fff" }}>{reply}</div>}
      </Card>
    </div>
  );
}

export function ClientCampaigns({ campaigns }) {
  if (!campaigns?.length) return <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No campaigns yet.</div>;
  const best = campaigns[0];
  return (
    <div>
      <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 12 }}>
        {campaigns.length} campaigns running — sorted by ROAS. Top performer is highlighted.
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {campaigns.map((c) => (
          <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
            borderRadius: "var(--radius-md)", background: c.id === best.id ? "var(--green-bg)" : "var(--bg-base)",
            border: `1px solid ${c.id === best.id ? "var(--green-base)" : "var(--border-subtle)"}` }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{c.name} {c.id === best.id && "🏆"}</div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{c.platform} · {c.leads} leads</div>
            </div>
            <span className="font-data" style={{ fontSize: 13, color: roasColor(c.roas) }}>{c.roas.toFixed(2)}x</span>
          </div>
        ))}
      </div>
    </div>
  );
}
