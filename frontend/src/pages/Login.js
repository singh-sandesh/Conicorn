import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Button, Input, Logo } from "../components/ui";

export default function Login() {
  const nav = useNavigate();
  const { login } = useApp();
  const [email, setEmail] = useState("demo@conicorn.app");
  const [password, setPassword] = useState("conicorn123");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      await login(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name.split(" ")[0]}`);
      nav("/app/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20,
      position: "relative", overflow: "hidden" }}>
      <div className="ambient-glow" style={{ top: "-20%", left: "30%" }} />
      <div style={{ width: 400, maxWidth: "100%", position: "relative", zIndex: 1 }}>
        <div style={{ marginBottom: 28, display: "flex", justifyContent: "center" }}><Logo size={34} /></div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-xl)", padding: 32, boxShadow: "var(--shadow-lg)" }}>
          <h1 className="font-display" style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>Welcome back</h1>
          <p style={{ margin: "0 0 22px", color: "var(--text-secondary)", fontSize: 13 }}>
            Sign in to your revenue engine.
          </p>
          <form onSubmit={submit}>
            <Input label="Email" type="email" value={email} testid="login-email"
              onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Password" type="password" value={password} testid="login-password"
              onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" loading={loading} data-testid="login-submit"
              style={{ width: "100%", marginTop: 6 }}>Sign in</Button>
          </form>
          <div style={{ marginTop: 18, fontSize: 13, color: "var(--text-secondary)", textAlign: "center" }}>
            No account? <Link to="/register" style={{ color: "var(--brand-accent)" }}>Create one</Link>
          </div>
        </div>
        <div style={{ marginTop: 16, textAlign: "center", fontSize: 12, color: "var(--text-muted)" }}>
          Demo: demo@conicorn.app / conicorn123
        </div>
      </div>
    </div>
  );
}
