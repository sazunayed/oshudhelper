import { NextResponse } from "next/server";
import { rateLimit, peekRateLimit, consumeProviderBudget } from "@/lib/rate-limit";
import { aiConfigured, aiJson } from "@/lib/ai";

// POST /api/explain  { medicines: [{ name, strength, schedule_raw, schedule, instruction_note }] }
// Returns { explanations: [{ name, text }] } with plain-language Bangla notes.
// Informational only: the model never changes a dose and the UI says so.
export const maxDuration = 60;

// Public route that spends paid model quota, so limit per IP like /parse.
const EXPLAIN_LIMITS = [
  { limit: 5, windowMs: 60 * 1000 },
  { limit: 20, windowMs: 60 * 60 * 1000 },
];

const MAX_MEDICINES = 30;
const MAX_NAME = 120;
const MAX_SHORT = 100;
const MAX_NOTE = 200;
const MAX_TEXT = 600;

const EXPLAIN_PROMPT = `You write short plain-language notes for Oshudh, a medicine app for Bangladesh.
You are NOT a doctor. You never change, add or remove any dose or timing.
You receive medicines already read from a prescription, with the schedule exactly as the doctor wrote it.

For each medicine, in the same order, write 2 to 3 short sentences IN BANGLA (Bangla script):
1. What this medicine is generally used for. General purpose only, not a diagnosis.
2. How to take it, following the schedule and timing note exactly as given.
3. One common caution, for example taking it after food if the note says so. Do not invent new instructions.
If you do not recognise a medicine name, say that in Bangla and do not guess its use.
Do not mention any strength or dose that was not given to you.
End each note with the line: ডাক্তার বা ফার্মাসিস্টের সাথে নিশ্চিত হোন।

Output JSON only: { "explanations": [ "note for medicine 1", "note for medicine 2" ] }
Return the same number of items, in the same order.`;

function str(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

// Rebuilds each medicine from string fields only. Anything else is dropped.
function sanitize(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  if (list.length > MAX_MEDICINES) return null;
  const out = [];
  for (const m of list) {
    const name = str(m && m.name, MAX_NAME);
    if (!name) return null;
    const s = m.schedule && typeof m.schedule === "object" ? m.schedule : {};
    out.push({
      name,
      strength: str(m.strength, MAX_SHORT),
      schedule_raw: str(m.schedule_raw, MAX_SHORT),
      morning: str(s.morning, MAX_SHORT) || "none",
      noon: str(s.noon, MAX_SHORT) || "none",
      night: str(s.night, MAX_SHORT) || "none",
      note: str(m.instruction_note, MAX_NOTE),
    });
  }
  return out;
}

function describe(m) {
  return [
    `${m.name}${m.strength ? ` ${m.strength}` : ""}`,
    `written schedule: ${m.schedule_raw || "not given"}`,
    `morning: ${m.morning}, noon: ${m.noon}, night: ${m.night}`,
    `timing note: ${m.note || "none"}`,
  ].join(" | ");
}

function validate(data, count) {
  if (!data || !Array.isArray(data.explanations)) {
    throw new Error("model returned bad explanation data");
  }
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = data.explanations[i];
    out.push(typeof t === "string" && t.trim() ? t.trim().slice(0, MAX_TEXT) : null);
  }
  return out;
}

function tooMany(retryAfter) {
  return NextResponse.json(
    { error: "Too many requests in a short time. Please wait a little and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export async function POST(req) {
  const peek = await peekRateLimit(req, "explain", EXPLAIN_LIMITS);
  if (!peek.ok) return tooMany(peek.retryAfter);
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Send a list of medicines." }, { status: 400 });
    }
    const meds = sanitize(body && body.medicines);
    if (!meds) {
      return NextResponse.json(
        { error: "Send a list of medicines with names." },
        { status: 400 }
      );
    }
    if (!aiConfigured()) {
      return NextResponse.json(
        { error: "Bangla explanations are not available right now." },
        { status: 503 }
      );
    }

    const rl = await rateLimit(req, "explain", EXPLAIN_LIMITS);
    if (!rl.ok) return tooMany(rl.retryAfter);

    if (!(await consumeProviderBudget())) {
      return NextResponse.json(
        { error: "Oshudh has hit its daily limit. Please try again tomorrow." },
        { status: 503 }
      );
    }

    const list = meds.map((m, i) => `${i + 1}. ${describe(m)}`).join("\n");
    const data = await aiJson({
      systemPrompt: EXPLAIN_PROMPT,
      userText: `Medicines:\n${list}`,
      temperature: 0.2,
      maxTokens: 2048,
    });
    const texts = validate(data, meds.length);

    // Names come from the request, never from the model.
    return NextResponse.json({
      explanations: meds.map((m, i) => ({ name: m.name, text: texts[i] })),
    });
  } catch (err) {
    console.error("explain failed:", err);
    // 429/503/529 = the model is busy or over its limit, not a broken request.
    const busy = Boolean(err && [429, 503, 529].includes(err.status));
    return NextResponse.json(
      {
        error: busy
          ? "The AI is busy right now. Please wait a minute and try again."
          : "Bangla explanation is not available right now. Please try again.",
      },
      { status: 503 }
    );
  }
}
