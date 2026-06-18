import React, { useEffect, useState } from "react";
import { Plus, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { Card, Button, Textarea, Skeleton, PageHeader } from "../components/ui";

export default function Onboarding() {
  const [tpl, setTpl] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.get("/onboarding/template").then(({ data }) => setTpl(data)); }, []);

  const setField = (i, k, v) => { const fields = [...tpl.fields]; fields[i] = { ...fields[i], [k]: v }; setTpl({ ...tpl, fields }); };
  const addField = () => setTpl({ ...tpl, fields: [...tpl.fields, { id: "field_" + Date.now(),
    label: "New question", type: "text", section: "Custom", required: false, maps_to: "" }] });
  const removeField = (i) => setTpl({ ...tpl, fields: tpl.fields.filter((_, idx) => idx !== i) });
  const save = async () => {
    setSaving(true);
    try { await api.put("/onboarding/template", { welcome_message: tpl.welcome_message, fields: tpl.fields });
      toast.success("Onboarding form saved — used for every new client"); } catch { toast.error("Failed"); } finally { setSaving(false); }
  };

  const sel = { background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-sm)",
    color: "var(--text-primary)", padding: "8px 10px", fontSize: 13 };

  return (
    <div>
      <div className="ambient-glow" style={{ top: -40, right: "25%", width: "40%", opacity: 0.4 }} />
      <PageHeader title="Onboarding Form" subtitle="Build it once — auto-sent to every new client you add">
        <Button onClick={save} loading={saving} data-testid="save-template"><Plus size={0} style={{ display: "none" }} />Save form</Button>
      </PageHeader>

      {!tpl ? <Skeleton h={400} /> : (
        <div style={{ maxWidth: 820 }}>
          <div style={{ background: "var(--blue-bg)", border: "1px solid var(--blue-base)", borderRadius: "var(--radius-md)",
            padding: "12px 16px", marginBottom: 18, fontSize: 13, color: "var(--blue-base)", display: "flex", gap: 8 }}>
            <ExternalLink size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Every time you add a client, this form is auto-sent (email + WhatsApp). Their answers flow straight into
              the client profile, channels and Brand Voice — and you can edit anything afterwards from the client.</span>
          </div>

          <Card style={{ marginBottom: 16 }}>
            <Textarea label="Welcome message (top of the form)" value={tpl.welcome_message}
              onChange={(e) => setTpl({ ...tpl, welcome_message: e.target.value })} rows={2} testid="onb-welcome" />
          </Card>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 className="font-display" style={{ fontSize: 16, margin: 0 }}>Questions ({tpl.fields.length})</h3>
            <Button variant="secondary" onClick={addField} data-testid="add-field" style={{ fontSize: 12.5, padding: "8px 14px" }}>
              <Plus size={14} /> Add question</Button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {tpl.fields.map((f, i) => (
              <Card key={f.id || i} style={{ padding: 14 }} data-testid={`field-row-${i}`}>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8, marginBottom: 8 }}>
                  <input value={f.label} onChange={(e) => setField(i, "label", e.target.value)} placeholder="Question label" style={sel} />
                  <input value={f.section} onChange={(e) => setField(i, "section", e.target.value)} placeholder="Section" style={sel} />
                  <select value={f.type} onChange={(e) => setField(i, "type", e.target.value)} style={sel}>
                    {["text", "textarea", "email", "tel", "url"].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Saves to:</span>
                  <select value={f.maps_to || ""} onChange={(e) => setField(i, "maps_to", e.target.value)} style={{ ...sel, padding: "6px 8px", fontSize: 12 }}>
                    {tpl.map_options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <label style={{ fontSize: 12, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                    <input type="checkbox" checked={f.required} onChange={(e) => setField(i, "required", e.target.checked)} /> Required
                  </label>
                  <button onClick={() => removeField(i)} data-testid={`remove-field-${i}`} style={{ marginLeft: "auto", background: "none",
                    border: "none", color: "var(--red-text)", cursor: "pointer" }}><Trash2 size={15} /></button>
                </div>
              </Card>
            ))}
          </div>
          <Button onClick={save} loading={saving} style={{ marginTop: 18 }}>Save onboarding form</Button>
        </div>
      )}
    </div>
  );
}
