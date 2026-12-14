"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_TIMES,
  MAX_CUSTOM,
  RINGTONES,
  SLOT_LABEL,
  SNOOZE_MINUTES,
  dueReminders,
  format12,
  loadCustom,
  loadSettings,
  nextOf,
  audioReady,
  playRingtone,
  saveCustom,
  stopRingtone,
  saveSettings,
  showReminder,
  slotsWithDoses,
  suggestTimes,
  unlockAudio,
} from "@/lib/reminders";

// Dose alarms for the results screen. Prescription times come from the
// prescription and can be changed. Custom alarms are added by the user with
// their own label and time. Alarms ring while Oshudh is open or running in
// the background; a fully closed app needs a server push service.
//
// onAlarm() is called when an alarm rings, so the page can switch to this tab.
export default function Reminders({ medicines, onAlarm }) {
  const [settings, setSettings] = useState({
    times: DEFAULT_TIMES,
    on: false,
    ringtone: "bell",
  });
  const [customs, setCustoms] = useState([]);
  const [newLabel, setNewLabel] = useState("");
  const [newTime, setNewTime] = useState("09:00");
  const [formError, setFormError] = useState("");
  const [supported, setSupported] = useState(true);
  const [perm, setPerm] = useState("default");
  const [ringing, setRinging] = useState(null);
  const [notice, setNotice] = useState("");
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const fired = useRef(new Set());
  const medsRef = useRef(medicines);
  const settingsRef = useRef(settings);
  const customsRef = useRef(customs);
  const onAlarmRef = useRef(onAlarm);
  const timers = useRef([]);
  medsRef.current = medicines;
  settingsRef.current = settings;
  customsRef.current = customs;
  onAlarmRef.current = onAlarm;

  useEffect(() => {
    // Mounts once per parsed prescription, so prescription times are reset here.
    const saved = loadSettings();
    const next = {
      times: suggestTimes(medsRef.current),
      on: saved.on,
      ringtone: saved.ringtone,
    };
    saveSettings(next);
    setSettings(next);
    setCustoms(loadCustom());

    const ok = "Notification" in window;
    setSupported(ok);
    if (ok) setPerm(Notification.permission);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const clock = setInterval(() => setNow(new Date()), 30000);
    const pending = timers.current;
    return () => {
      clearInterval(clock);
      pending.forEach(clearTimeout);
    };
  }, []);

  function fire(r) {
    showReminder(r);
    playRingtone(settingsRef.current.ringtone);
    setRinging(r);
    setSoundBlocked(false);
    if (onAlarmRef.current) onAlarmRef.current();
    // Browsers can keep audio muted until a click. If so, the banner offers a tap.
    setTimeout(() => setSoundBlocked(!audioReady()), 600);
  }

  function hearAlarm() {
    unlockAudio();
    playRingtone(settingsRef.current.ringtone);
    setTimeout(() => setSoundBlocked(!audioReady()), 600);
  }

  useEffect(() => {
    if (!settings.on) return;
    const tick = () => {
      const due = dueReminders(
        medsRef.current,
        settingsRef.current.times,
        new Date(),
        fired.current,
        customsRef.current
      );
      for (const r of due) fire(r);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [settings.on, settings.times, customs]);

  function update(patch) {
    const next = { ...settingsRef.current, ...patch };
    setSettings(next);
    saveSettings(next);
  }

  async function setOn(on) {
    unlockAudio();
    if (on && "Notification" in window && Notification.permission !== "granted") {
      setPerm(await Notification.requestPermission());
    }
    update({ on });
    setNotice("");
  }

  function addCustom() {
    const label = newLabel.trim();
    if (!label) {
      setFormError("Enter a name for this alarm.");
      return;
    }
    if (customs.length >= MAX_CUSTOM) {
      setFormError(`You can add up to ${MAX_CUSTOM} custom alarms.`);
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(newTime)) {
      setFormError("Pick a time.");
      return;
    }
    const next = [...customs, { id: `c${Date.now()}`, label, time: newTime }];
    setCustoms(next);
    saveCustom(next);
    setNewLabel("");
    setFormError("");
    // Adding an alarm turns alarms on, so it does not stay silent.
    if (!settingsRef.current.on) setOn(true);
  }

  function removeCustom(id) {
    const next = customs.filter((c) => c.id !== id);
    setCustoms(next);
    saveCustom(next);
  }

  function testAlarm() {
    unlockAudio();
    fire({
      key: `test|${Date.now()}`,
      title: "Oshudh · Test alarm",
      body: "Alarms are working on this device.",
    });
  }

  function dismiss() {
    stopRingtone();
    setRinging(null);
  }

  function snooze() {
    stopRingtone();
    const r = ringing;
    setRinging(null);
    if (!r) return;
    const id = setTimeout(
      () => fire({ ...r, key: `${r.key}|snooze|${Date.now()}` }),
      SNOOZE_MINUTES * 60 * 1000
    );
    timers.current.push(id);
    setNotice(`Snoozed for ${SNOOZE_MINUTES} minutes.`);
  }

  const slots = slotsWithDoses(medicines);
  const items = [
    ...slots.map((slot) => ({ label: SLOT_LABEL[slot], time: settings.times[slot] })),
    ...customs.map((c) => ({ label: c.label, time: c.time })),
  ];
  const next = settings.on ? nextOf(items, now) : null;
  const namesFor = (slot) =>
    medicines
      .filter((m) => m.schedule && m.schedule[slot] && m.schedule[slot] !== "none")
      .map((m) => `${m.name}${m.strength ? ` ${m.strength}` : ""}`)
      .join(", ");

  let statusNote = "";
  if (!supported) {
    statusNote = "Notifications are not supported here. Alarms ring while Oshudh is open.";
  } else if (perm === "denied") {
    statusNote = "Notifications are blocked. Alarms ring while Oshudh is open.";
  }

  return (
    <section className="am">
      <div className="am-head">
        <div>
          <p className="am-title">Dose alarms</p>
          <p className="am-sub">
            {!settings.on ? (
              "Off"
            ) : next ? (
              <>
                Next <span className="am-mono">{format12(next.time)}</span> · {next.label}
              </>
            ) : (
              "No more alarms today"
            )}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={settings.on}
          aria-label="Dose alarms"
          className={`am-switch${settings.on ? " on" : ""}`}
          disabled={items.length === 0}
          onClick={() => setOn(!settings.on)}
        >
          <span />
        </button>
      </div>

      {statusNote && <p className="am-note">{statusNote}</p>}

      {/* Portal to <body> so the overlay covers the whole screen. */}
      {ringing &&
        createPortal(
          <div
            className="alarm-full"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="alarm-full-title"
          >
            <div className="alarm-full-box">
              <h2 id="alarm-full-title">Take your medicine right now</h2>
              <p>{ringing.body}</p>
              {soundBlocked && (
                <p className="am-err">
                  Sound is blocked by the browser.{" "}
                  <button className="am-link" onClick={hearAlarm}>
                    Tap here to hear the alarm
                  </button>
                </p>
              )}
              <div className="alarm-full-actions">
                <button className="btn" onClick={dismiss} autoFocus>
                  Stop
                </button>
                <button className="btn ghost" onClick={snooze}>
                  Snooze {SNOOZE_MINUTES} min
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {slots.length > 0 && (
        <div className="am-group-block">
          <p className="am-group">From your prescription</p>
          <ul className="am-list">
            {slots.map((slot) => (
              <li className="am-row" key={slot}>
                <div className="am-meta">
                  <span className="am-slot">{SLOT_LABEL[slot]}</span>
                  <span className="am-names">{namesFor(slot)}</span>
                </div>
                <input
                  type="time"
                  lang="en-US"
                  className="am-time"
                  aria-label={`${SLOT_LABEL[slot]} alarm time`}
                  value={settings.times[slot]}
                  onChange={(e) =>
                    update({ times: { ...settings.times, [slot]: e.target.value } })
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="am-group-block">
        <p className="am-group">Custom alarms</p>
        {customs.length === 0 && (
          <p className="am-note">Add your own alarm, for example a vitamin or a family reminder.</p>
        )}
        {customs.map((c) => (
          <div className="am-cu-row" key={c.id}>
            <span className="am-slot am-cu-label">{c.label}</span>
            <span className="am-cu-time">{format12(c.time)}</span>
            <button
              className="am-link am-remove"
              onClick={() => removeCustom(c.id)}
              aria-label={`Remove ${c.label}`}
            >
              Remove
            </button>
          </div>
        ))}
        {customs.length < MAX_CUSTOM && (
          <form
            className="am-add"
            onSubmit={(e) => {
              e.preventDefault();
              addCustom();
            }}
          >
            <input
              className="am-input"
              placeholder="Name, for example Vitamin D"
              maxLength={40}
              value={newLabel}
              aria-label="Alarm name"
              onChange={(e) => {
                setNewLabel(e.target.value);
                setFormError("");
              }}
            />
            <input
              type="time"
              lang="en-US"
              className="am-time am-time-sm"
              aria-label="Alarm time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
            />
            <button type="submit" className="am-add-btn">
              Add
            </button>
          </form>
        )}
        {formError && <p className="am-err">{formError}</p>}
      </div>

      <div className="am-foot">
        <div className="am-tones">
          <span className="am-tones-label">Ringtone</span>
          <div className="am-seg" role="radiogroup" aria-label="Ringtone">
            {Object.keys(RINGTONES).map((key) => {
              const on = settings.ringtone === key;
              return (
                <button
                  key={key}
                  role="radio"
                  aria-checked={on}
                  className={`am-seg-btn${on ? " on" : ""}`}
                  onClick={() => {
                    unlockAudio();
                    update({ ringtone: key });
                    playRingtone(key, 2);
                  }}
                >
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
              );
            })}
          </div>
        </div>
        <button className="am-link" onClick={testAlarm}>
          Test alarm
        </button>
      </div>

      {notice && <p className="am-note">{notice}</p>}
    </section>
  );
}
