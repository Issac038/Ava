const els = {
  thread: document.getElementById("thread"),
  log: document.getElementById("log"),
  empty: document.getElementById("empty"),
  setup: document.getElementById("setup"),
  form: document.getElementById("composer"),
  input: document.getElementById("input"),
  send: document.getElementById("send"),
  newChat: document.getElementById("newChat"),
  status: document.getElementById("status"),
};

const STORAGE_KEY = "ava.chat.v1";

let messages = load();
let busy = false;

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(parsed)) {
      return parsed.filter((m) => m && typeof m.content === "string" && m.content.trim());
    }
  } catch {
    /* ignore corrupt state */
  }
  return [];
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)));
  } catch {
    /* storage full or blocked */
  }
}

function clock() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function addRow(role, text) {
  const row = document.createElement("div");
  row.className = `row ${role === "user" ? "me" : role === "error" ? "error" : "them"}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.append(bubble);
  if (role !== "error") {
    const time = document.createElement("span");
    time.className = "time";
    time.textContent = clock();
    row.append(time);
  }
  els.log.append(row);
  els.empty.hidden = true;
  return bubble;
}

function typingRow() {
  const row = document.createElement("div");
  row.className = "row them typing";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  for (let i = 0; i < 3; i += 1) bubble.append(document.createElement("i"));
  row.append(bubble);
  els.log.append(row);
  els.empty.hidden = true;
  scrollDown(true);
  return row;
}

function scrollDown(force = false) {
  const gap = els.thread.scrollHeight - els.thread.scrollTop - els.thread.clientHeight;
  if (force || gap < 140) els.thread.scrollTop = els.thread.scrollHeight;
}

function resize() {
  els.input.style.height = "auto";
  els.input.style.height = `${Math.min(els.input.scrollHeight, 132)}px`;
}

function setBusy(value) {
  busy = value;
  els.send.disabled = value;
  els.status.textContent = value ? "typing…" : "online";
}

function render() {
  els.log.textContent = "";
  els.empty.hidden = messages.length > 0;
  for (const m of messages) addRow(m.role, m.content);
  scrollDown(true);
}

async function sendMessage(text) {
  const content = String(text ?? "").trim();
  if (!content || busy) return;

  els.input.value = "";
  resize();

  messages.push({ role: "user", content });
  save();
  addRow("user", content);
  scrollDown(true);
  setBusy(true);

  const typing = typingRow();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      typing.remove();
      addRow("error", data.error || `Something went wrong (${res.status}).`);
      els.setup.hidden = res.status !== 503 ? els.setup.hidden : false;
      return;
    }

    typing.remove();
    const bubble = addRow("assistant", "");
    let reply = "";

    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        bubble.textContent = reply;
        scrollDown();
      }
    }

    reply = reply.trim();
    if (!reply) {
      bubble.textContent = "…";
      addRow("error", "The reply came back empty. Try again?");
      return;
    }
    bubble.textContent = reply;
    messages.push({ role: "assistant", content: reply });
    save();
    scrollDown();
  } catch {
    typing.remove();
    addRow("error", "Couldn't reach the server. Is it still running?");
  } finally {
    setBusy(false);
  }
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(els.input.value);
});

els.input.addEventListener("input", () => {
  els.send.disabled = busy || !els.input.value.trim();
  resize();
  scrollDown();
});

els.input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage(els.input.value);
  }
});

els.newChat.addEventListener("click", () => {
  if (busy) return;
  messages = [];
  save();
  render();
  els.input.focus();
});

for (const chip of document.querySelectorAll(".chip")) {
  chip.addEventListener("click", () => sendMessage(chip.textContent));
}

async function init() {
  render();
  els.send.disabled = true;
  els.input.focus();
  try {
    const res = await fetch("/api/status");
    const data = await res.json();
    els.setup.hidden = Boolean(data.configured);
    if (data.model && data.configured) els.status.textContent = "online";
  } catch {
    els.status.textContent = "offline";
  }
}

init();
