import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { Logo, Button } from "../components/ui";

function Field({ f, value, onChange }) {
  const common = { width: "100%", background: "var(--bg-base)", border: "1px solid var(--border-default)",
    borderRadius: "var(--radius-md)", color: "var(--text-primary)", fontSize: 14, padding: "10px 14px",
    outline: "none", fontFamily: "var(--font-body)" };
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
        {f.label} {f.required && <span style={{ color: "var(--red-text)" }}>*</span>}
      </label>
      {f.type === "textarea" ? (
        <textarea rows={3} style={{ ...common, resize: "vertical", lineHeight: 1.6 }}
          value={value || ""} placeholder={f.placeholder || ""} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type={f.type === "tel" ? "tel" : f.type === "email" ? "email" : "text"} style={{ ...common, height: 42 }}
          value={value || ""} placeholder={f.placeholder || ""} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export default function Onboard() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get(`/onboard/${token}`).then(({ data }) => {
      setData(data); setAnswers(data.answers || {});
      if (data.status === "SUBMITTED" || data.status === "COMPLETE") setDone(true);
    }).catch(() => setErr(true));
  }, [token]);

  const submit = async () => {
    const missing = data.fields.filter((f) => f.required && !answers[f.id]);
    if (missing.length) return toast.error(`Please fill: ${missing.map((f) => f.label).join(", ")}`);
    setSubmitting(true);
    try { await api.post(`/onboard/${token}`, { answers }); setDone(true); }
    catch { toast.error("Submission failed"); } finally { setSubmitting(false); }
  };

  if (err) return <Center>This onboarding link is invalid or expired.</Center>;
  if (!data) return <Center>Loading…</Center>;

  const accent = data.agency.primary_color;
  const sections = [...new Set(data.fields.map((f) => f.section))];

  if (done) return (
    <Center>
      <div style={{ textAlign: "center", maxWidth: 440 }}>
        <CheckCircle2 size={56} color="var(--green-base)" style={{ marginBottom: 20 }} />
        <h1 className="font-display" style={{ fontSize: 26, fontWeight: 700, margin: "0 0 10px" }}>You're all set!</h1>
        <p style={{ color: "var(--text-secondary)" }}>
          Thanks {data.client_name} — {data.agency.name} has received your details and will start setting up your campaigns. 🚀
        </p>
      </div>
    </Center>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", padding: "40px 20px", position: "relative", overflow: "hidden" }}>
      <div className="ambient-glow" style={{ top: "-20%", left: "30%", width: "50%" }} />
      <div style={{ maxWidth: 640, margin: "0 auto", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
          <Logo size={26} /><span style={{ color: "var(--text-muted)", fontSize: 13 }}>· {data.agency.name}</span>
        </div>
        <div className="floating-element" style={{ display: "inline-block", marginBottom: 8 }}>
          <span style={{ display: "inline-block", width: 48, height: 48, borderRadius: "var(--radius-md)",
            background: accent, color: "#05070D", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 22 }}>
            {data.client_name[0]}</span>
        </div>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 700, margin: "12px 0 8px" }}>
          Welcome, {data.client_name}</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: 32, fontSize: 15 }}>{data.welcome_message}</p>

        {sections.map((sec) => (
          <div key={sec} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)", padding: 24, marginBottom: 18 }}>
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 600, margin: "0 0 18px" }}>{sec}</h2>
            {data.fields.filter((f) => f.section === sec).map((f) => (
              <Field key={f.id} f={f} value={answers[f.id]}
                onChange={(v) => setAnswers({ ...answers, [f.id]: v })} />
            ))}
          </div>
        ))}
        <Button onClick={submit} loading={submitting} data-testid="onboard-submit"
          style={{ width: "100%", padding: "14px", fontSize: 15, background: accent }}>Submit details</Button>
      </div>
    </div>
  );
}

function Center({ children }) {
  return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20,
    color: "var(--text-secondary)", background: "var(--bg-base)" }}>{children}</div>;
}
