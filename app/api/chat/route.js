import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";
import { SYSTEM_PROMPT } from "../../prompt";

const field = { type: "string" };
const tools = [{
  type: "function",
  function: {
    name: "save_lead",
    description: "Lưu thông tin liên hệ mà khách vừa cung cấp",
    parameters: { type: "object", properties: { name: field, phone: field, email: field, note: field } },
  },
}];

export async function POST(req) {
  try {
    const { sessionId, messages } = await req.json();
    const input = (Array.isArray(messages) ? messages : [])
      .slice(-8) // gói miễn phí giới hạn token mỗi phút
      .filter((m) => ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
    if (!/^[0-9a-f-]{36}$/i.test(sessionId) || input.at(-1)?.role !== "user")
      return Response.json({ error: "Yêu cầu không hợp lệ" }, { status: 400 });

    // Groq có API tương thích OpenAI nên vẫn dùng thư viện openai
    const ai = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
    const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
    const history = [{ role: "system", content: SYSTEM_PROMPT }, ...input];
    const ask = async () =>
      (await ai.chat.completions.create({ model, messages: history, tools })).choices[0].message;

    let msg = await ask();
    for (let i = 0; i < 3 && msg.tool_calls?.length; i++) {
      history.push({ role: "assistant", content: msg.content, tool_calls: msg.tool_calls });
      for (const call of msg.tool_calls) {
        const { name, phone, email, note } = JSON.parse(call.function.arguments);
        // Bỏ trường trống để không ghi đè thông tin đã lưu trước đó
        const lead = Object.fromEntries(
          Object.entries({ name, phone, email, note }).filter(([, v]) => v)
        );
        const { error } = await db.from("leads").upsert({ session_id: sessionId, ...lead });
        if (error) console.error(error);
        history.push({ role: "tool", tool_call_id: call.id, content: error ? "Lưu thất bại" : "Đã lưu" });
      }
      msg = await ask();
    }

    const reply = msg.content || "Bạn có thể nói rõ hơn được không?";
    const { error } = await db.from("messages").insert([
      { session_id: sessionId, role: "user", content: input.at(-1).content },
      { session_id: sessionId, role: "assistant", content: reply },
    ]);
    if (error) console.error(error);
    return Response.json({ reply });
  } catch (e) {
    console.error(e);
    if (e.status === 429)
      return Response.json({ error: "Đang quá nhiều lượt hỏi, bạn thử lại sau nhé." }, { status: 429 });
    return Response.json({ error: "Hệ thống đang lỗi, bạn thử lại nhé." }, { status: 500 });
  }
}
