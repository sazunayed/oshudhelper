// Picks AI providers from env and tries them in order.
// Order: MODEL_PROVIDER (if set), then every other provider with a key
// (GEMINI, META). If one fails (rate limit, model error, timeout), the next
// one is tried. "mock" is never used here; the parse route handles it.

import {
  IX_PROMPT,
  geminiJson,
  geminiParsePrescription,
  validateInteractions,
} from "@/lib/providers/gemini";
import { metaParsePrescription } from "@/lib/providers/meta";

export function aiProviders() {
  const explicit = (process.env.MODEL_PROVIDER || "").trim();
  const order = [];
  if (explicit) order.push(explicit);
  if (process.env.GEMINI_API_KEY) order.push("gemini");
  if (process.env.META_API_KEY) order.push("meta");
  return [...new Set(order)];
}

// First provider to try, or "mock" when nothing is configured.
export function aiProvider() {
  return aiProviders()[0] || "mock";
}

// True when a real model can answer text calls (interactions, explanations).
export function aiConfigured() {
  return aiProviders().some(
    (p) =>
      (p === "gemini" && Boolean(process.env.GEMINI_API_KEY))
  );
}

async function firstThatWorks(providers, run) {
  let lastErr = new Error("No AI provider configured");
  for (const p of providers) {
    if (p === "mock") continue;
    try {
      return await run(p);
    } catch (err) {
      lastErr = err;
      console.error(`${p} failed, trying the next provider:`, err && err.message);
    }
  }
  throw lastErr;
}

export async function aiParsePrescription(imageDataUrl) {
  return firstThatWorks(aiProviders(), async (p) => {
    if (p === "gemini") return geminiParsePrescription(imageDataUrl);
    if (p === "meta") return metaParsePrescription(imageDataUrl);
    throw new Error(`Unknown provider: ${p}`);
  });
}

export async function aiJson({ systemPrompt, userText, temperature, maxTokens }) {
  return firstThatWorks(aiProviders(), async (p) => {
    if (p === "gemini") {
      return geminiJson({
        systemPrompt,
        parts: [{ text: userText }],
        temperature,
        maxOutputTokens: maxTokens,
      });
    }
    throw new Error(`Text calls are not supported by ${p}`);
  });
}

export async function aiCheckInteractions(medicines) {
  const list = (medicines || [])
    .map((m) => `${m.name}${m.strength ? ` ${m.strength}` : ""}`.trim())
    .filter(Boolean);
  if (list.length < 2) return { interactions: [] };
  const data = await aiJson({
    systemPrompt: IX_PROMPT,
    userText: `Medicines: ${list.join(", ")}`,
    temperature: 0.1,
    maxTokens: 2048,
  });
  return validateInteractions(data, medicines);
}
