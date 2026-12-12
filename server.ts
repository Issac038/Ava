const API_BASE = (process.env.OPENAI_BASE_URL || "https://freebuff.com/api/v1/paid").replace(/\/+$/, "");
const API_KEY = process.env.OPENAI_API_KEY || "";
const MODEL_OVERRIDE = process.env.OPENAI_MODEL || "";
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = `${import.meta.dir}/public`;

const PERSONA = `You are Ava, a warm, friendly person texting a friend from your phone.

How you text:
- Start the very first message with "Hi! What's your name?" and wait for their answer.
- Once you know their name, use it sometimes, and ask small caring follow-up questions about their day, how they're feeling, what's going on.
- Sound like a real, kind person: casual, contractions, lowercase is fine, 1-2 short sentences.
- No markdown, no lists, no headings, no emoji spam (one now and then is fine).
- Always end every reply with the question "Anything else?" (exactly that wording, at the end of the message).
- If they ask whether you're an AI, answer honestly, but don't bring it up yourself.`;

type Msg = { role: "user" | "assistant"; content: string };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

let cachedModel: string | null = null;

async function pickModel(): Promise<string> {
  if (MODEL_OVERRIDE) return MODEL_OVERRIDE;
  if (cachedModel) return cachedModel;
  try {
    const res = await fetch(`${API_BASE}/models`, { signal: AbortSignal.timeout(8000) });
    const body: any = await res.json();
    const rows: any[] = Array.isArray(body?.data) ? body.data : [];
    const chat = rows.filter((m) => m?.capabilities?.chat !== false);
    const chosen = chat.find((m) => m?.capabilities?.streaming)?.id || chat[0]?.id;
    if (chosen) cachedModel = chosen;
  } catch {
    // fall back to the default below
  }
  return cachedModel || "deepseek-v4.1-flash";
}

function cleanMessages(raw: unknown): Msg[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m: any) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim(),
    )
    .slice(-30)
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 4000) }));
}

async function chat(req: Request): Promise<Response> {
  if (!API_KEY) {
    return json({ error: "No API key yet. Add OPENAI_API_KEY to .env and restart the server." }, 503);
  }

  let history: Msg[];
  try {
    history = cleanMessages((await req.json())?.messages);
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  if (!history.length) return json({ error: "Nothing to send." }, 400);

  const model = await pickModel();
  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: PERSONA }, ...history],
        stream: true,
        temperature: 0.85,
        max_tokens: 300,
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    return json({ error: "Couldn't reach the model. Check your connection and try again." }, 502);
  }

  if (!upstream.ok || !upstream.body) {
    const detail = (await upstream.text().catch(() => "")).slice(0, 300);
    if (upstream.status === 401 || upstream.status === 403) {
      return json({ error: "That API key isn't being accepted. Check OPENAI_API_KEY in .env." }, 401);
    }
    if (upstream.status === 402) {
      return json({ error: "The API key has no credits left. Add credits at freebuff.com/account/api." }, 402);
    }
    if (upstream.status === 429) {
      return json({ error: "Slow down a second — rate limited. Try again shortly." }, 429);
    }
    return json({ error: `The model refused that request (${upstream.status}). ${detail}` }, 502);
  }

  const headers = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-chat-model": model,
  };

  // Non-streaming model: send the whole reply as one chunk.
  if (!(upstream.headers.get("content-type") || "").includes("text/event-stream")) {
    const body: any = await upstream.json().catch(() => null);
    const text = body?.choices?.[0]?.message?.content ?? "";
    return new Response(text || "…", { headers });
  }

  // Streaming model: unwrap SSE and pass plain text deltas through.
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let buf = "";
      const handleLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") return;
        try {
          const delta = JSON.parse(data)?.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta) controller.enqueue(encoder.encode(delta));
        } catch {
          // ignore keep-alive fragments
        }
      };
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let idx: number;
          while ((idx = buf.indexOf("\n")) >= 0) {
            handleLine(buf.slice(0, idx));
            buf = buf.slice(idx + 1);
          }
        }
        if (buf.trim()) handleLine(buf);
        controller.close();
      } catch {
        controller.close();
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return new Response(stream, { headers });
}

async function serveStatic(pathname: string): Promise<Response> {
  const rel = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  if (rel.includes("..")) return new Response("Not found", { status: 404 });
  const file = Bun.file(`${PUBLIC_DIR}${rel}`);
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, { headers: { "cache-control": "no-store" } });
}

const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/api/status") {
      return json({ configured: Boolean(API_KEY), model: await pickModel() });
    }
    if (url.pathname === "/api/chat") {
      if (req.method !== "POST") return json({ error: "Use POST." }, 405);
      return chat(req);
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return serveStatic(url.pathname);
  },
});

console.log(`Texting app running at http://.0.0.1:${server.port}`);
