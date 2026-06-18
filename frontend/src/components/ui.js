import React, { useEffect, useRef, useState } from "react";
import { pulseColor } from "../lib/utils";

export function Button({ variant = "primary", className = "", children, loading, ...props }) {
  const base = {
    fontFamily: "var(--font-body)", fontWeight: 500, fontSize: 14,
    padding: "10px 18px", borderRadius: "var(--radius-md)", cursor: "pointer",
    transition: "background var(--duration-fast) var(--ease-standard), border-color var(--duration-fast) var(--ease-standard), transform var(--duration-fast) var(--ease-standard), box-shadow var(--duration-fast) var(--ease-standard)",
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
    position: "relative",
  };
  const variants = {
    primary: { background: "var(--brand-primary)", color: "#fff", border: "none",
      boxShadow: "0 1px 2px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.06)" },
    secondary: { background: "transparent", color: "var(--text-primary)", border: "1px solid var(--border-default)" },
    danger: { background: "transparent", color: "var(--red-text)", border: "1px solid var(--red-base)" },
    ghost: { background: "transparent", color: "var(--text-secondary)", border: "none" },
  };
  return (
    <button
      {...props}
      className={`cn-btn cn-btn-${variant} ${className}`}
      style={{ ...base, ...variants[variant], opacity: props.disabled ? 0.5 : 1, ...props.style }}
    >
      <style>{`
        .cn-btn-primary:hover { background: #2C63AD !important; box-shadow: 0 4px 14px rgba(31,78,140,0.4) !important; }
        .cn-btn-primary:active { background: var(--brand-primary-hover) !important; transform: scale(0.97); }
        .cn-btn-secondary:hover { background: var(--bg-elevated) !important; border-color: var(--border-strong) !important; }
        .cn-btn-secondary:active { transform: scale(0.97); }
        .cn-btn-danger:hover { background: var(--red-bg) !important; }
        .cn-btn-ghost:hover { color: var(--text-primary) !important; }
      `}</style>
      {loading ? <span className="cn-spin" style={{ width: 14, height: 14, border: "2px solid currentColor", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> : children}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </button>
  );
}

export function Card({ children, className = "", interactive, style, ...props }) {
  return (
    <div
      {...props}
      className={`cn-card ${interactive ? "cn-card-int" : ""} ${className}`}
      style={{
        background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
        borderRadius: "var(--radius-lg)", padding: "20px 24px",
        transition: "border-color var(--duration-base) var(--ease-standard), box-shadow var(--duration-base) var(--ease-standard), transform var(--duration-base) var(--ease-standard)",
        ...style,
      }}
    >
      <style>{`.cn-card-int { cursor: pointer; }
        .cn-card-int:hover { border-color: var(--border-default); transform: translateY(-2px); box-shadow: var(--shadow-md); }
        .cn-card-int:active { transform: translateY(0) scale(0.99); }`}</style>
      {children}
    </div>
  );
}

const badgeStyles = {
  positive: { background: "var(--green-bg)", color: "var(--green-text)" },
  negative: { background: "var(--red-bg)", color: "var(--red-text)" },
  warning: { background: "var(--amber-bg)", color: "var(--amber-text)" },
  info: { background: "var(--blue-bg)", color: "var(--blue-base)" },
  neutral: { background: "var(--bg-elevated)", color: "var(--text-secondary)" },
};

export function Badge({ tone = "neutral", children, style }) {
  return (
    <span style={{ ...badgeStyles[tone], fontSize: 11, fontWeight: 500, padding: "3px 8px",
      borderRadius: "var(--radius-sm)", letterSpacing: "0.2px", display: "inline-flex",
      alignItems: "center", gap: 4, whiteSpace: "nowrap", ...style }}>
      {children}
    </span>
  );
}

export function ProfitPulse({ roas }) {
  const color = pulseColor(roas);
  return <span className="profit-pulse" style={{ background: color, width: "100%",
    boxShadow: roas > 3 ? "var(--shadow-glow-green)" : roas < 1 ? "var(--shadow-glow-red)" : "none" }} />;
}

function useCountUp(target, duration = 600) {
  const [val, setVal] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const start = prev.current; const diff = target - start; const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min((t - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(start + diff * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else prev.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]); // eslint-disable-line
  return val;
}

export function MetricCard({ label, value, format = (v) => Math.round(v), delta, accent, pulse, roas, testid }) {
  const v = useCountUp(typeof value === "number" ? value : 0);
  return (
    <Card data-testid={testid} style={{ position: "relative", overflow: "hidden" }}>
      <div className="label-caps" style={{ marginBottom: 8 }}>{label}</div>
      <div className="font-data" style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.5px",
        color: accent || "var(--text-primary)" }}>
        {format(v)}
      </div>
      {pulse && <div style={{ marginTop: 8, width: "60%" }}><ProfitPulse roas={roas} /></div>}
      {delta != null && (
        <div style={{ marginTop: 6, fontSize: 12, fontWeight: 500,
          color: delta >= 0 ? "var(--green-text)" : "var(--red-text)" }}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs prev
        </div>
      )}
    </Card>
  );
}

export function Skeleton({ h = 20, w = "100%", style }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />;
}

export function Modal({ open, onClose, title, children, width = 520 }) {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
      backdropFilter: "blur(4px)", zIndex: 100, display: "flex", alignItems: "center",
      justifyContent: "center", padding: 20, animation: "fadein 200ms var(--ease-out)" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-xl)",
        boxShadow: "var(--shadow-lg)", width, maxWidth: "100%", maxHeight: "88vh", overflow: "auto",
        animation: "modalin 240ms var(--ease-out)" }}>
        <style>{`@keyframes fadein { from { opacity: 0; } } @keyframes modalin { from { opacity: 0; transform: scale(0.97); } }`}</style>
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border-subtle)",
          display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h2>
          <button onClick={onClose} data-testid="modal-close" style={{ background: "none", border: "none",
            color: "var(--text-secondary)", cursor: "pointer", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: "24px" }}>{children}</div>
      </div>
    </div>
  );
}

export function Input({ label, testid, ...props }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <div className="label-caps" style={{ marginBottom: 6 }}>{label}</div>}
      <input {...props} data-testid={testid} style={{ width: "100%", background: "var(--bg-base)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
        color: "var(--text-primary)", fontSize: 14, padding: "10px 14px", height: 40,
        outline: "none", transition: "border-color var(--duration-fast)", ...props.style }}
        onFocus={(e) => (e.target.style.borderColor = "var(--brand-primary)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--border-default)")} />
    </div>
  );
}

export function Textarea({ label, testid, rows = 3, ...props }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <div className="label-caps" style={{ marginBottom: 6 }}>{label}</div>}
      <textarea {...props} rows={rows} data-testid={testid} style={{ width: "100%", background: "var(--bg-base)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
        color: "var(--text-primary)", fontSize: 14, padding: "10px 14px", outline: "none",
        resize: "vertical", fontFamily: "var(--font-body)", lineHeight: 1.6, ...props.style }}
        onFocus={(e) => (e.target.style.borderColor = "var(--brand-primary)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--border-default)")} />
    </div>
  );
}

export function Reveal({ children, delay = 0, style, className = "" }) {
  const ref = useRef(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVis(true); obs.disconnect(); } },
      { threshold: 0.08 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return <div ref={ref} className={`reveal ${vis ? "is-visible" : ""} ${className}`}
    style={{ transitionDelay: `${delay}ms`, ...style }}>{children}</div>;
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end",
      marginBottom: 24, flexWrap: "wrap", gap: 16, position: "relative" }}>
      <div style={{ position: "relative", zIndex: 1 }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>{title}</h1>
        {subtitle && <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: 14 }}>{subtitle}</p>}
      </div>
      <div style={{ display: "flex", gap: 10, position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}

export function Logo({ size = 28, showText = true, color = "var(--text-primary)" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="32" y2="32">
            <stop stopColor="#1F4E8C" /><stop offset="1" stopColor="#6F9CEB" />
          </linearGradient>
        </defs>
        <path d="M26 4 L14 22 L20 22 L26 4 Z" fill="url(#cg)" />
        <path d="M6 26 a10 10 0 0 1 14 -9" stroke="url(#cg)" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      {showText && <span className="font-display" style={{ fontSize: size * 0.62, fontWeight: 700,
        letterSpacing: "-0.5px", color }}>Conicorn</span>}
    </div>
  );
}
