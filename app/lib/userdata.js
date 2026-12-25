import { dbGet, dbSet } from "@/lib/db";

// Per-user documents: settings, dose state by day, nurse profiles, alert log.
export const getDoc = async (uid, kind, fallback) =>
  (await dbGet(`oshudh:${kind}:${uid}`)) ?? fallback;
export const putDoc = (uid, kind, value) => dbSet(`oshudh:${kind}:${uid}`, value);

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE = /^[+0-9 ()-]{7,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRIORITIES = ["Routine", "High", "Critical"];
const ALERT_AFTER = [15, 30, 60];
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function cleanSettings(input) {
  const meals = input?.meals || {};
  const alerts = input?.alerts || {};
  const time = (v, d) => (TIME.test(v) ? v : d);
  return {
    lang: input?.lang === "bn" ? "bn" : "en",
    meals: {
      breakfast: time(meals.breakfast, "08:00"),
      lunch: time(meals.lunch, "14:00"),
      dinner: time(meals.dinner, "20:00"),
    },
    alerts: {
      sound: alerts.sound !== false,
      remind: alerts.remind !== false,
      summary: alerts.summary !== false,
    },
  };
}

export function cleanDoses(input) {
  if (!DATE.test(input?.date || "")) return { error: "Invalid date." };
  const state = {};
  const entries = Object.entries(input.state || {}).slice(0, 200);
  for (const [key, v] of entries) {
    if (key.length > 200 || !v || typeof v !== "object") continue;
    state[key] = {
      taken: v.taken === true,
      enabled: v.enabled !== false,
      alerted: v.alerted === true,
      snoozedUntil: typeof v.snoozedUntil === "string" ? v.snoozedUntil.slice(0, 40) : null,
    };
  }
  return { date: input.date, state };
}

// Keeps dose history for 30 days.
export function pruneDoses(doc, keepFrom) {
  const out = {};
  for (const [d, v] of Object.entries(doc || {})) if (d >= keepFrom) out[d] = v;
  return out;
}

// Relatives without consent are dropped on the server.
export function cleanPatients(input) {
  if (!Array.isArray(input)) return { error: "Expected a list of patients." };
  if (input.length > 20) return { error: "Too many patients." };
  const out = [];
  for (const p of input) {
    const name = str(p?.name, 80);
    if (!name) continue;
    const relatives = (Array.isArray(p.relatives) ? p.relatives : [])
      .slice(0, 10)
      .map((r) => ({ name: str(r?.name, 60), phone: str(r?.phone, 20), consent: r?.consent === true }))
      .filter((r) => r.name && PHONE.test(r.phone) && r.consent);
    out.push({
      id: str(p.id, 40) || Math.random().toString(36).slice(2),
      name,
      rx: str(p.rx, 120),
      priority: PRIORITIES.includes(p.priority) ? p.priority : "High",
      alertAfter: ALERT_AFTER.includes(Number(p.alertAfter)) ? Number(p.alertAfter) : 30,
      active: p.active !== false,
      quiet: p.quiet !== false,
      instructions: str(p.instructions, 500),
      relatives,
    });
  }
  return { patients: out };
}

export const isValidDate = (d) => DATE.test(d || "");
