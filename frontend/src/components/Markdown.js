import React from "react";

// Minimal markdown renderer for AI output (headings, bold, lists, paragraphs)
export default function Markdown({ text }) {
  if (!text) return null;
  const lines = text.split("\n");
  const blocks = [];
  let list = [];
  const flush = () => {
    if (list.length) {
      blocks.push(<ul key={blocks.length} style={{ margin: "6px 0 14px", paddingLeft: 20,
        color: "var(--text-secondary)" }}>{list.map((li, i) => <li key={i} style={{ marginBottom: 5,
        lineHeight: 1.6 }}>{inline(li)}</li>)}</ul>);
      list = [];
    }
  };
  const inline = (s) => {
    const parts = s.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((p, i) => p.startsWith("**") && p.endsWith("**")
      ? <strong key={i} style={{ color: "var(--text-primary)" }}>{p.slice(2, -2)}</strong>
      : <React.Fragment key={i}>{p}</React.Fragment>);
  };
  lines.forEach((raw, idx) => {
    const l = raw.trim();
    if (l.startsWith("### ")) { flush(); blocks.push(<h4 key={idx} className="font-display" style={{ fontSize: 15,
      fontWeight: 600, margin: "16px 0 6px" }}>{l.slice(4)}</h4>); }
    else if (l.startsWith("## ")) { flush(); blocks.push(<h3 key={idx} className="font-display" style={{ fontSize: 17,
      fontWeight: 600, margin: "20px 0 8px", color: "var(--brand-accent)" }}>{l.slice(3)}</h3>); }
    else if (l.startsWith("# ")) { flush(); blocks.push(<h2 key={idx} className="font-display" style={{ fontSize: 20,
      fontWeight: 700, margin: "20px 0 10px" }}>{l.slice(2)}</h2>); }
    else if (l.startsWith("- ") || l.startsWith("* ")) { list.push(l.slice(2)); }
    else if (/^\d+\.\s/.test(l)) { list.push(l.replace(/^\d+\.\s/, "")); }
    else if (l === "") { flush(); }
    else { flush(); blocks.push(<p key={idx} style={{ margin: "0 0 12px", color: "var(--text-secondary)",
      lineHeight: 1.7, fontSize: 14 }}>{inline(l)}</p>); }
  });
  flush();
  return <div>{blocks}</div>;
}
