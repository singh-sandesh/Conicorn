import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Button, Input, Logo } from "../components/ui";

export default function Register() {
  const nav = useNavigate();
  const { login } = useApp();
  const [form, setForm] = useState({ name: "", email: "", password: "", agency_name: "" });
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", form);
      await login(data.token, data.user);
      toast.success("Agency created");
      nav("/app/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20,
      position: "relative", overflow: "hidden" }}>
      <div className="ambient-glow" style={{ top: "-20%", right: "20%" }} />
      <div style={{ width: 400, maxWidth: "100%", position: "relative", zIndex: 1 }}>
        <div style={{ marginBottom: 28, display: "flex", justifyContent: "center" }}><Logo size={34} /></div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-xl)", padding: 32, boxShadow: "var(--shadow-lg)" }}>
          <h1 className="font-display" style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>Start your engine</h1>
          <p style={{ margin: "0 0 22px", color: "var(--text-secondary)", fontSize: 13 }}>
            Create your agency workspace.
          </p>
          <form onSubmit={submit}>
            <Input label="Your name" value={form.name} testid="reg-name" onChange={set("name")} required />
            <Input label="Agency name" value={form.agency_name} testid="reg-agency" onChange={set("agency_name")} required />
            <Input label="Email" type="email" value={form.email} testid="reg-email" onChange={set("email")} required />
            <Input label="Password" type="password" value={form.password} testid="reg-password" onChange={set("password")} required />
            <Button type="submit" loading={loading} data-testid="reg-submit"
              style={{ width: "100%", marginTop: 6 }}>Create account</Button>
          </form>
          <div style={{ marginTop: 18, fontSize: 13, color: "var(--text-secondary)", textAlign: "center" }}>
            Already have one? <Link to="/login" style={{ color: "var(--brand-accent)" }}>Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
