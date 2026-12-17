"use client";
import { useEffect, useRef, useState } from "react";

export default function Page() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useRef(null);
  const end = useRef(null);

  useEffect(() => { end.current?.scrollIntoView(); }, [messages, busy]);

  async function send(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    session.current ??= crypto.randomUUID();
    const next = [...messages, { role: "user", content }];
    setMessages(next); setText(""); setBusy(true); setError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.current, messages: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setMessages(messages); setText(content);
      setError(err.message || "Không gửi được, bạn thử lại nhé.");
    }
    setBusy(false);
  }

  return (
    <main>
      <header>SmartHome Premium</header>
      <section aria-live="polite">
        <p className="assistant">Em chào anh/chị! Anh/chị đang tìm laptop, máy tính bảng hay thiết bị nào ạ?</p>
        {messages.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}
        {busy && <p className="assistant">Đang trả lời…</p>}
        {error && <p role="alert">{error}</p>}
        <div ref={end} />
      </section>
      <small>Thông tin bạn gửi được xử lý bằng AI và lưu lại để tư vấn. Để lại liên hệ nghĩa là bạn đồng ý cho chúng tôi liên hệ.</small>
      <form onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
          placeholder="Nhập câu hỏi…" aria-label="Câu hỏi" />
        <button disabled={busy}>Gửi</button>
      </form>
    </main>
  );
}
