"use client";

import { useEffect, useState } from "react";

const DEFAULT_SETTINGS = {
  lang: "en",
  meals: { breakfast: "08:00", lunch: "14:00", dinner: "20:00" },
  alerts: { sound: true, remind: true, summary: true },
};

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" className={`st-switch${on ? " on" : ""}`} onClick={() => onChange(!on)} aria-pressed={on} aria-label={label}>
      {on ? "ON" : "OFF"}
    </button>
  );
}

// Profile, language, meal times, alarm switches, and data export. Saved per account.
export default function SettingsPage({ user, prescriptions, onSaveProfile }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [s, setS] = useState(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(user?.name || "");
    setPhone(user?.phone || "");
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLoaded(true);
      return;
    }
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setS(d.settings))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [user]);

  async function save() {
    setBusy(true);
    setStatus("");
    try {
      if (user) {
        await onSaveProfile({ name, phone });
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(s),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not save settings.");
        setS(data.settings);
      }
      setStatus("Changes saved.");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  function exportData() {
    const data = {
      exportedAt: new Date().toISOString(),
      profile: user ? { name, email: user.email, phone } : null,
      settings: s,
      savedPrescriptions: prescriptions.filter((p) => !p.demo),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "oshudh-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const initial = (name || user?.email || "?").charAt(0).toUpperCase();
  const setAlert = (k, v) => setS((x) => ({ ...x, alerts: { ...x.alerts, [k]: v } }));
  const setMeal = (k, v) => setS((x) => ({ ...x, meals: { ...x.meals, [k]: v } }));

  return (
    <section className="st">
      <p className="st-kicker">Account & preferences</p>
      <h1>Settings</h1>
      <p className="st-sub">Manage your profile, language, dose alarm behaviour, and saved prescription data.</p>

      <div className="st-block">
        <h2>1. Profile</h2>
        <div className="st-profile">
          <span className="st-avatar" aria-hidden="true">{initial}</span>
          <div>
            <strong>{name || "Your name"}</strong>
            <small>{user?.email || "Sign in to edit your profile"}</small>
          </div>
        </div>
        <div className="st-row2">
          <label>
            Full name
            <input value={name} onChange={(e) => setName(e.target.value)} disabled={!user} />
          </label>
          <label>
            Phone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+880 17XX-XXXXXX" disabled={!user} />
          </label>
        </div>
      </div>

      <div className="st-block">
        <h2>2. Language & region</h2>
        <div className="st-seg" role="group" aria-label="Language">
          <button type="button" className={s.lang === "en" ? "on" : ""} onClick={() => setS((x) => ({ ...x, lang: "en" }))}>English</button>
          <button type="button" className={s.lang === "bn" ? "on" : ""} onClick={() => setS((x) => ({ ...x, lang: "bn" }))}>বাংলা</button>
        </div>
        {s.lang === "bn" && (
          <p className="st-note">Your choice is saved. Most of the app is still in English; Bangla labels are being added.</p>
        )}
        <div className="st-row3">
          {["breakfast", "lunch", "dinner"].map((k) => (
            <label key={k}>
              {k[0].toUpperCase() + k.slice(1)}
              <input type="time" value={s.meals[k]} onChange={(e) => setMeal(k, e.target.value)} />
            </label>
          ))}
        </div>
        <p className="st-note">These are the meal times for the morning, afternoon, and night alarms.</p>
      </div>

      <div className="st-block">
        <h2>3. Dose alarms & notifications</h2>
        <div className="st-line">
          <span>Sound & vibration alerts</span>
          <Toggle on={s.alerts.sound} onChange={(v) => setAlert("sound", v)} label="Sound and vibration alerts" />
        </div>
        <div className="st-line">
          <span>Remind again after 15 minutes</span>
          <Toggle on={s.alerts.remind} onChange={(v) => setAlert("remind", v)} label="Remind again after 15 minutes" />
        </div>
        <div className="st-line">
          <span>Daily morning summary</span>
          <Toggle on={s.alerts.summary} onChange={(v) => setAlert("summary", v)} label="Daily morning summary" />
        </div>
      </div>

      <div className="st-actions">
        <button type="button" className="btn" onClick={save} disabled={busy || !user || !loaded}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="btn ghost" onClick={exportData}>Export my data</button>
        {status && <span className="st-status" role="status">{status}</span>}
      </div>
      {!user && <p className="hint">Sign in to save your profile and settings.</p>}
    </section>
  );
}
