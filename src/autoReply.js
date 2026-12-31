import { NewMessage } from "teleproto/events";
import { CONFIG } from "./config.js";
import { glitchFrame, runGlitchAnimation } from "./glitch.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
const PRIMARY_TIMEOUT_MS = 2500;
const FALLBACK_TIMEOUT_MS = 4000;

const SYSTEM_PROMPT =
  "You are a strict message classifier. Reply with ONLY YES or NO, nothing else. " +
  "Reply YES if the message is a New Year congratulation or greeting in English, Uzbek (Latin or Cyrillic), or Russian. " +
  "Examples that are YES: Happy New Year, Yangi yil bilan, Yangi yil muborak, bayram bilan, tabriklayman, " +
  "С Новым годом, с наступающим, поздравляю с НГ. " +
  "Reply NO for normal small talk, questions, advertisements, or any message that is not a New Year greeting.";

const repliedSenders = new Set();
const pendingSenders = new Set();

async function askGroq(model, text, timeoutMs) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Connection: "keep-alive",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        // gpt-oss is a reasoning model: 5 tokens only produces reasoning,
        // never the answer, so keep a small but sufficient budget.
        max_tokens: 64,
        reasoning_effort: "low",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const message = data?.choices?.[0]?.message || {};
    let answer = (message.content || "").trim().toUpperCase();
    if (!answer) {
      // Fallback if the answer landed in the reasoning field.
      const reasoning = (message.reasoning || "").trim().toUpperCase();
      const match = reasoning.match(/\b(YES|NO)\b[^A-Z]*$/);
      answer = match ? match[1] : "";
    }
    return answer.startsWith("YES");
  } finally {
    clearTimeout(timer);
  }
}

export async function classify(text) {
  let lastErr;
  for (let i = 0; i < MODELS.length; i++) {
    const model = MODELS[i];
    const timeoutMs = i === 0 ? PRIMARY_TIMEOUT_MS : FALLBACK_TIMEOUT_MS;
    const started = Date.now();
    try {
      const isGreeting = await askGroq(model, text, timeoutMs);
      return { isGreeting, model, ms: Date.now() - started };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("All Groq models failed");
}

async function handleIncoming(client, event) {
  const msg = event.message;
  if (!CONFIG.autoReplyEnabled) return;
  if (!msg || msg.out) return;
  if (!event.isPrivate) return;

  if (CONFIG.autoReplyOnlyAfterMidnight && Date.now() < CONFIG.targetDate.getTime()) {
    return;
  }

  const text = (msg.text || "").trim();
  if (!text) return;

  const sender =
    typeof msg.getSender === "function"
      ? await msg.getSender().catch(() => undefined)
      : undefined;
  if (sender?.bot) return;

  const senderId = String(msg.senderId ?? "");
  if (!senderId) return;
  if (repliedSenders.has(senderId) || pendingSenders.has(senderId)) return;

  pendingSenders.add(senderId);
  try {
    const started = Date.now();
    const { isGreeting, model, ms } = await classify(text);
    console.log(
      `[AUTO-REPLY] ${senderId}: ${isGreeting ? "YES" : "NO"} (${model}, ${ms}ms)`,
    );

    if (!isGreeting) return;

    repliedSenders.add(senderId);

    const sentMsg = await msg.reply({
      message: glitchFrame(CONFIG.newYearMessage, new Set(), 1),
      parseMode: "markdown",
    });
    console.log(
      `[AUTO-REPLY] ${senderId}: glitch started (${Date.now() - started}ms total)`,
    );
    await runGlitchAnimation(sentMsg, CONFIG.newYearMessage);
  } catch (err) {
    console.error(`[AUTO-REPLY] ${senderId}: failed (${err?.message || err})`);
  } finally {
    pendingSenders.delete(senderId);
  }
}

export function registerAutoReply(client) {
  client.addEventHandler(
    (event) => {
      handleIncoming(client, event).catch((err) => {
        console.error("[AUTO-REPLY] handler error:", err?.message || err);
      });
    },
    new NewMessage({ incoming: true }),
  );

  console.log(
    `Groq auto-reply ready! (enabled=${CONFIG.autoReplyEnabled}, onlyAfterMidnight=${CONFIG.autoReplyOnlyAfterMidnight})`,
  );
}
