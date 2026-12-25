"use client";

import { useMemo, useState } from "react";

// Times used for each slot. Per-user meal times are in Settings.
export const SLOTS = [
  { key: "morning", label: "Morning", time: [8, 0], title: "Morning · 08:00 AM" },
  { key: "noon", label: "Afternoon", time: [14, 0], title: "Afternoon · 02:00 PM" },
  { key: "night", label: "Night", time: [20, 0], title: "Night · 08:00 PM" },
];

export function fmtTime(h, m) {
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ap}`;
}

// One alarm per medicine per slot. `key` is stable across days so the
// taken / enabled state can be stored against it.
export function buildAlarms(medicines) {
  const out = [];
  medicines.forEach((m) => {
    SLOTS.forEach((s) => {
      const val = (m.schedule || {})[s.key];
      if (val && val !== "none") {
        const name = `${m.name} ${m.strength || ""}`.trim();
        out.push({
          key: `${name}|${s.key}`,
          slot: s.key,
          h: s.time[0],
          mins: s.time[0] * 60 + s.time[1],
          name,
          dose: val,
          note: m.instruction_note || "",
        });
      }
    });
  });
  return out.sort((a, b) => a.mins - b.mins);
}

export default function DoseAlarms({ medicines, isDemo, signedIn, doses, onUpdate, onOpenSaved }) {
  const [, setPermTick] = useState(0);
  const alarms = useMemo(() => buildAlarms(medicines), [medicines]);
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const isTaken = (k) => !!doses[k]?.taken;
  const isOn = (k) => doses[k]?.enabled !== false;
  const upcoming = alarms.find((a) => !isTaken(a.key) && a.mins >= nowMins && isOn(a.key)) || null;
  const takenCount = alarms.filter((a) => isTaken(a.key)).length;
  const activeCount = alarms.filter((a) => isOn(a.key)).length;
  const dateLabel = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  const snoozeUntil = upcoming && doses[upcoming.key]?.snoozedUntil;
  const notifyState = typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";

  if (alarms.length === 0) {
    return (
      <section className="al">
        <p className="al-kicker">Daily schedule — {dateLabel}</p>
        <h1>Dose alarms</h1>
        <p className="al-empty">
          No dose alarms yet. Scan a prescription and tap Set all alarms, or open a saved prescription.
        </p>
        <button type="button" className="btn ghost" onClick={onOpenSaved}>
          Go to saved prescriptions
        </button>
      </section>
    );
  }

  function snooze() {
    if (!upcoming) return;
    onUpdate(upcoming.key, { snoozedUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
  }

  async function enableNotifications() {
    if (!("Notification" in window)) return;
    await Notification.requestPermission();
    setPermTick((n) => n + 1); // re-render with the new permission
  }

  return (
    <section className="al">
      <div className="al-head">
        <p className="al-kicker">Daily schedule — {dateLabel}</p>
        <h1>Dose alarms</h1>
        <p className="al-sub">
          {activeCount} alarms active today · {takenCount} taken, {alarms.length - takenCount} upcoming
        </p>
      </div>

      {isDemo && <p className="demo-banner">Demo data. Alarms are built from the sample prescriptions.</p>}
      {!signedIn && (
        <p className="demo-banner">Sign in to keep your dose history across devices. Changes stay on this page until you refresh.</p>
      )}

      {notifyState === "default" && (
        <div className="al-permission">
          <span>Allow browser notifications so Oshudh can remind you when a dose is due.</span>
          <button type="button" className="btn ghost" onClick={enableNotifications}>Enable reminders</button>
        </div>
      )}
      {notifyState === "denied" && (
        <p className="demo-banner">Browser notifications are blocked. Reminders still appear while Oshudh is open.</p>
      )}

      {upcoming ? (
        <div className="al-next">
          <div>
            <p className="al-next-k">
              <span className="al-dot" /> Next dose in {Math.max(0, upcoming.mins - nowMins)} min
            </p>
            <p className="al-next-t">
              {fmtTime(upcoming.h, 0)} — {upcoming.name}
            </p>
            <p className="al-next-s">
              {upcoming.dose}
              {upcoming.note ? ` · ${upcoming.note}` : ""}
            </p>
            {snoozeUntil && new Date(snoozeUntil) > now && (
              <p className="al-next-s">Snoozed until {new Date(snoozeUntil).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</p>
            )}
          </div>
          <div className="al-next-actions">
            <button type="button" className="btn ghost" onClick={snooze}>Snooze 15m</button>
            <button type="button" className="btn" onClick={() => onUpdate(upcoming.key, { taken: true })}>
              Mark taken
            </button>
          </div>
        </div>
      ) : (
        <div className="al-next al-next-done">
          {takenCount === alarms.length ? "All doses for today are marked taken." : "No more doses scheduled for today."}
        </div>
      )}

      <div className="al-timeline">
        {SLOTS.map((s) => {
          const list = alarms.filter((a) => a.slot === s.key);
          if (list.length === 0) return null;
          return (
            <div key={s.key} className="al-group">
              <p className="al-group-h">{s.title}</p>
              {list.map((a) => (
                <div key={a.key} className={`al-row${isTaken(a.key) ? " done" : ""}`}>
                  <span className="al-time">{fmtTime(a.h, 0)}</span>
                  <button
                    type="button"
                    className={`al-mark${isTaken(a.key) ? " on" : ""}`}
                    onClick={() => onUpdate(a.key, { taken: !isTaken(a.key) })}
                    aria-label={isTaken(a.key) ? `Undo taken: ${a.name}` : `Mark taken: ${a.name}`}
                  >
                    {isTaken(a.key) ? "✓" : ""}
                  </button>
                  <div className="al-info">
                    <strong>{a.name}</strong>
                    <small>
                      {isTaken(a.key) ? "Marked taken · " : ""}
                      {a.dose}
                      {a.note ? ` · ${a.note}` : ""}
                    </small>
                  </div>
                  <button
                    type="button"
                    className={`al-switch${isOn(a.key) ? " on" : ""}`}
                    onClick={() => onUpdate(a.key, { enabled: !isOn(a.key) })}
                    aria-pressed={isOn(a.key)}
                    aria-label={`Alarm for ${a.name} ${isOn(a.key) ? "on" : "off"}`}
                  >
                    {isOn(a.key) ? "ON" : "OFF"}
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
