// Medicine-time reminders, client side only.
// No server, no database, no login. Only the alarm times, the on/off flag and
// the ringtone choice are stored in this browser. Medicine details stay in
// memory on the page and are never written to storage.

export const DEFAULT_TIMES = { morning: "08:00", noon: "13:00", night: "21:00" };
export const SNOOZE_MINUTES = 10;

const TIMES_KEY = "oshudh-reminder-times";
const ON_KEY = "oshudh-reminders-on";
const RING_KEY = "oshudh-ringtone";
const WINDOW_MINUTES = 30; // fire only inside this window after the set time

export const SLOT_LABEL = {
  morning: "সকাল · Morning",
  noon: "দুপুর · Noon",
  night: "রাত · Night",
};

// Built-in tones, made with the Web Audio API so no sound files are needed.
// Each step is [frequency in Hz (0 = silence), duration in seconds].
export const RINGTONES = {
  bell: { label: "Bell · ঘণ্টা", steps: [[880, 0.35], [1174, 0.6]] },
  beep: {
    label: "Beep · বিপ",
    steps: [[1000, 0.18], [0, 0.12], [1000, 0.18], [0, 0.12], [1000, 0.18]],
  },
  rise: {
    label: "Rise · সুর",
    steps: [[523, 0.15], [659, 0.15], [784, 0.15], [1047, 0.35]],
  },
};

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(TIMES_KEY) || "null");
    const times = { ...DEFAULT_TIMES };
    for (const k of Object.keys(DEFAULT_TIMES)) {
      if (saved && /^\d{2}:\d{2}$/.test(saved[k])) times[k] = saved[k];
    }
    const ringtone = localStorage.getItem(RING_KEY);
    return {
      times,
      on: localStorage.getItem(ON_KEY) === "1",
      ringtone: RINGTONES[ringtone] ? ringtone : "bell",
    };
  } catch {
    return { times: { ...DEFAULT_TIMES }, on: false, ringtone: "bell" };
  }
}

export function saveSettings({ times, on, ringtone }) {
  try {
    localStorage.setItem(TIMES_KEY, JSON.stringify(times));
    localStorage.setItem(ON_KEY, on ? "1" : "0");
    localStorage.setItem(RING_KEY, ringtone);
  } catch {
    // Storage can be blocked (private mode). Reminders still work for this visit.
  }
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function hasDose(m, slot) {
  return Boolean(m.schedule && m.schedule[slot] && m.schedule[slot] !== "none");
}

// Returns the reminders due right now that have not fired yet.
// `fired` is a Set owned by the caller, so each slot fires once per day.
export function dueReminders(medicines, times, now, fired, customs = []) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const day = now.toDateString();
  const out = [];
  for (const slot of Object.keys(DEFAULT_TIMES)) {
    const diff = nowMin - toMinutes(times[slot]);
    if (diff < 0 || diff >= WINDOW_MINUTES) continue;
    if (!medicines.some((m) => hasDose(m, slot))) continue;
    // The time is part of the key, so a changed time can ring again today.
    const key = `${day}|${slot}|${times[slot]}`;
    if (fired.has(key)) continue;
    fired.add(key);
    // No medicine names in the notification: lock screens are visible to
    // other people. The app shows the details.
    out.push({
      key,
      title: "Oshudh · ওষুধের সময়",
      body: `${SLOT_LABEL[slot]}: ওষুধ খাওয়ার সময় হয়েছে। Time to take your medicine.`,
    });
  }
  // Custom alarms: user-named, fire once per day at their own time.
  for (const c of customs) {
    const diff = nowMin - toMinutes(c.time);
    if (diff < 0 || diff >= WINDOW_MINUTES) continue;
    const key = `${day}|c|${c.id}`;
    if (fired.has(key)) continue;
    fired.add(key);
    out.push({ key, title: "Oshudh · Reminder", body: `${c.label}: time to take it.` });
  }
  return out;
}

export async function showReminder({ key, title, body }) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    return;
  }
  const options = {
    body,
    icon: "/icon.svg",
    tag: key,
    requireInteraction: true,
    vibrate: [800, 200, 800, 200, 800, 200, 800],
  };
  // On Android, notifications must go through the service worker.
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) return reg.showNotification(title, options);
  }
  return new Notification(title, options);
}

let audioCtx = null;

// Plays the chosen tone while the page is open. A notification on Android
// uses the phone's own notification sound, so the chosen tone is heard only
// when Oshudh is open or in the background.
export const RING_SECONDS = 30;
const RING_PEAK = 1; // full volume
const RING_GAP = 0.25; // silence between repeats of the tone
let activeNodes = [];

// True when the browser will let the alarm make sound right now.
export function audioReady() {
  return Boolean(audioCtx) && audioCtx.state === "running";
}

// Silences the alarm right away (Dismiss, Snooze, or a new tone).
export function stopRingtone() {
  if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(0);
  for (const n of activeNodes) {
    try {
      n.stop();
    } catch {
      // Already stopped.
    }
  }
  activeNodes = [];
}

// Schedules the chosen tone to repeat for `seconds` (default 15). Scheduling
// happens on the audio clock, so it keeps ringing even if the tab is in the
// background. Playing a new tone or calling stopRingtone() cancels it.
export function playRingtone(name, seconds = RING_SECONDS) {
  const tone = RINGTONES[name] || RINGTONES.bell;
  stopRingtone();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();

    if (navigator.vibrate && seconds > 3) {
      const pattern = [];
      for (let ms = 0; ms < seconds * 1000; ms += 1000) pattern.push(800, 200);
      navigator.vibrate(pattern);
    }

    const cycleLen = tone.steps.reduce((sum, [, d]) => sum + d, 0) + RING_GAP;
    const begin = audioCtx.currentTime + 0.05;
    const end = begin + seconds;
    for (let cycleStart = begin; cycleStart < end; cycleStart += cycleLen) {
      let t = cycleStart;
      for (const [freq, dur] of tone.steps) {
        if (freq > 0 && t < end) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          // A square wave sounds much louder than a sine at the same peak.
          osc.type = "square";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(RING_PEAK, t + 0.02);
          // Hold full volume, then fade only at the very end of the note.
          gain.gain.setValueAtTime(RING_PEAK, t + dur - 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(gain).connect(audioCtx.destination);
          osc.start(t);
          osc.stop(Math.min(t + dur, end));
          activeNodes.push(osc);
        }
        t += dur;
      }
    }
  } catch {
    // Audio blocked by the browser. The notification still shows.
  }
}

const SLOTS = Object.keys(DEFAULT_TIMES);

// Slots (morning/noon/night) that have at least one dose in this prescription.
export function slotsWithDoses(medicines) {
  return SLOTS.filter((slot) => medicines.some((m) => hasDose(m, slot)));
}

// Alarm times read from the prescription. The doses set the slots; the
// timing notes can move a slot (e.g. "empty stomach" -> earlier morning,
// "before sleep" -> later night). The user can change any time afterwards.
export function suggestTimes(medicines) {
  const times = { ...DEFAULT_TIMES };
  const notesFor = (slot) =>
    medicines
      .filter((m) => hasDose(m, slot))
      .map((m) => m.instruction_note || "")
      .join(" ");
  if (/empty stomach|khali pete|খালি পেটে/i.test(notesFor("morning"))) {
    times.morning = "07:00";
  }
  if (/before sleep|bed|ghum|ঘুমের আগে|ঘুমানোর/i.test(notesFor("night"))) {
    times.night = "22:00";
  }
  return times;
}

// Plain text for sharing. The user picks the recipient in their own share
// sheet or WhatsApp; the app never stores a phone number.
export function buildScheduleText(medicines, times) {
  const lines = ["Oshudh medicine schedule"];
  for (const slot of slotsWithDoses(medicines)) {
    const items = medicines
      .filter((m) => hasDose(m, slot))
      .map((m) => `${m.name}${m.strength ? ` ${m.strength}` : ""} (${m.schedule[slot]})`);
    lines.push(`${SLOT_LABEL[slot]} ${format12(times[slot])}: ${items.join(", ")}`);
  }
  lines.push("Verify with your pharmacist. Not medical advice.");
  return lines.join("\n");
}

// Browsers block sound until the user has clicked something on the page.
// Call this from a click handler (Turn on, Test, Preview) so later alarms can play.
export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {
    // Audio not available; notifications still work.
  }
}

// The next slot that will ring, counted from `now`. Returns null if none.
export function nextAlarm(times, slots, now) {
  if (!slots.length) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best = null;
  for (const slot of slots) {
    const diff = (toMinutes(times[slot]) - nowMin + 1440) % 1440;
    if (!best || diff < best.diff) best = { slot, time: times[slot], diff };
  }
  return best;
}

// "13:05" -> "1:05 PM", "00:30" -> "12:30 AM"
export function format12(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return String(hhmm);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export const MAX_CUSTOM = 10;
const CUSTOM_KEY = "oshudh-custom-alarms";

// Custom alarms live only in this browser: { id, label, time }.
export function loadCustom() {
  try {
    const list = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (c) =>
          c &&
          typeof c.id === "string" &&
          typeof c.label === "string" &&
          /^\d{2}:\d{2}$/.test(c.time)
      )
      .slice(0, MAX_CUSTOM);
  } catch {
    return [];
  }
}

export function saveCustom(list) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: custom alarms last for this visit only.
  }
}

// Next item in a list of { label, time } from `now`. Returns null if empty.
export function nextOf(items, now) {
  if (!items.length) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best = null;
  for (const it of items) {
    const diff = (toMinutes(it.time) - nowMin + 1440) % 1440;
    if (!best || diff < best.diff) best = { ...it, diff };
  }
  return best;
}
