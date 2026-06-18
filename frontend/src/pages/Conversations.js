import React, { useEffect, useState, useRef } from "react";
import { Send, Bot, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useApp } from "../store";
import { Card, Badge, PageHeader, Skeleton, Button } from "../components/ui";
import { timeAgo } from "../lib/utils";

const sentimentTone = { POSITIVE: "positive", NEGATIVE: "negative", NEUTRAL: "neutral" };
const intentTone = { HIGH: "positive", MEDIUM: "warning", LOW: "neutral" };

export default function Conversations() {
  const { activeClientId, activeClient } = useApp();
  const [list, setList] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!activeClientId) return;
    setList(null); setThread(null); setActiveId(null);
    api.get(`/conversations?clientId=${activeClientId}`).then(({ data }) => {
      setList(data.conversations);
      if (data.conversations.length) setActiveId(data.conversations[0].id);
    });
  }, [activeClientId]);

  useEffect(() => {
    if (!activeId) return;
    setThread(null);
    api.get(`/conversations/${activeId}`).then(({ data }) => setThread(data));
  }, [activeId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread?.messages?.length]);

  const send = async () => {
    if (!input.trim() || !activeId) return;
    const text = input; setInput(""); setSending(true);
    setThread((t) => ({ ...t, messages: [...t.messages, { id: "tmp", sender: "USER", body: text, time: new Date().toISOString() }] }));
    try {
      const { data } = await api.post(`/conversations/${activeId}/reply`, { body: text });
      setThread((t) => ({ ...t, messages: [...t.messages, { id: "ai", sender: "AI", body: data.reply, time: new Date().toISOString() }] }));
    } catch { toast.error("AI reply failed"); } finally { setSending(false); }
  };

  const takeover = async () => {
    const { data } = await api.post(`/conversations/${activeId}/takeover`);
    setThread((t) => ({ ...t, assigned_to_human: data.assigned_to_human }));
    toast.success(data.assigned_to_human ? "You've taken over" : "Released back to AI");
  };

  return (
    <div>
      <PageHeader title="Conversations" subtitle={`AI sales conversations for ${activeClient?.name || "—"}`} />
      <div style={{ display: "grid", gridTemplateColumns: "300px 1fr 280px", gap: 16, height: "calc(100vh - 180px)" }}>
        {/* List */}
        <Card style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }} data-testid="conv-list">
          <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)",
            fontSize: 13, color: "var(--text-secondary)" }}>{list?.length || 0} conversations</div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {!list ? <div style={{ padding: 16 }}><Skeleton h={60} /></div> :
              list.map((c) => (
                <button key={c.id} data-testid={`conv-${c.id}`} onClick={() => setActiveId(c.id)}
                  style={{ width: "100%", textAlign: "left", padding: "12px 16px", border: "none",
                    borderBottom: "1px solid var(--border-subtle)", cursor: "pointer",
                    background: c.id === activeId ? "var(--bg-overlay)" : "transparent" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--brand-primary)",
                      display: "grid", placeItems: "center", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>
                      {c.lead_name[0]}</div>
                    <span style={{ fontSize: 13.5, fontWeight: 500, flex: 1, color: "var(--text-primary)" }}>{c.lead_name}</span>
                    <Badge tone="neutral" style={{ fontSize: 9 }}>{c.channel.slice(0, 2)}</Badge>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden",
                    textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.last_message}</div>
                </button>
              ))}
          </div>
        </Card>

        {/* Thread */}
        <Card style={{ padding: 0, display: "flex", flexDirection: "column", overflow: "hidden" }} data-testid="conv-thread">
          {!thread ? <div style={{ padding: 24 }}><Skeleton h={300} /></div> : (
            <>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-subtle)",
                display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{thread.lead.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{thread.channel}</div>
                </div>
                <Button variant={thread.assigned_to_human ? "primary" : "secondary"} onClick={takeover}
                  data-testid="takeover-btn" style={{ fontSize: 12.5, padding: "8px 14px" }}>
                  {thread.assigned_to_human ? "Release to AI" : "Take over"}
                </Button>
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                {thread.messages.map((m) => {
                  const mine = m.sender !== "USER";
                  return (
                    <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "72%" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3,
                        justifyContent: mine ? "flex-end" : "flex-start" }}>
                        {m.sender === "AI" && <Badge tone="info" style={{ fontSize: 9 }}><Bot size={9} /> AI</Badge>}
                        {m.sender === "HUMAN" && <Badge tone="positive" style={{ fontSize: 9 }}>Agent</Badge>}
                      </div>
                      <div style={{ padding: "10px 14px", borderRadius: "var(--radius-md)", fontSize: 13.5,
                        lineHeight: 1.5,
                        background: m.sender === "USER" ? "var(--bg-overlay)" : m.sender === "AI" ? "var(--brand-primary)" : "var(--blue-base)",
                        color: m.sender === "USER" ? "var(--text-primary)" : "#fff" }}>{m.body}</div>
                    </div>
                  );
                })}
                {sending && <div style={{ alignSelf: "flex-end", color: "var(--text-muted)", fontSize: 12 }}>AI is typing…</div>}
                <div ref={bottomRef} />
              </div>
              <div style={{ padding: 14, borderTop: "1px solid var(--border-subtle)", display: "flex", gap: 8 }}>
                <input data-testid="conv-input" value={input} onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type as the customer to test the AI…"
                  style={{ flex: 1, background: "var(--bg-base)", border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-md)", color: "var(--text-primary)", padding: "10px 14px",
                    outline: "none", fontSize: 14 }} />
                <Button onClick={send} loading={sending} data-testid="conv-send"><Send size={16} /></Button>
              </div>
            </>
          )}
        </Card>

        {/* Details */}
        <Card data-testid="conv-details" style={{ overflowY: "auto" }}>
          {!thread ? <Skeleton h={200} /> : (
            <>
              <h3 className="font-display" style={{ fontSize: 15, fontWeight: 600, margin: "0 0 16px" }}>Lead Details</h3>
              {[["Name", thread.lead.name], ["Phone", thread.lead.phone], ["Email", thread.lead.email],
                ["Source", thread.lead.source_campaign]].map(([k, v]) => (
                <div key={k} style={{ marginBottom: 14 }}>
                  <div className="label-caps" style={{ fontSize: 10, marginBottom: 2 }}>{k}</div>
                  <div style={{ fontSize: 13, color: "var(--text-primary)" }}>{v || "—"}</div>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
                <Badge tone={intentTone[thread.lead.intent]}>Intent: {thread.lead.intent}</Badge>
                <Badge tone={sentimentTone[thread.sentiment]}>{thread.sentiment}</Badge>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
