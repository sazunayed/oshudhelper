"use client";

import { useEffect, useState } from "react";

const PRIORITIES = ["Routine", "High", "Critical"];
const newPatient = (name) => ({
  id: Math.random().toString(36).slice(2, 10),
  name,
  rx: "",
  priority: "High",
  alertAfter: 30,
  active: true,
  quiet: true,
  instructions: "",
  relatives: [],
});
const PHONE_OK = /^[+0-9 ()-]{7,20}$/;

// Nurse Agent: profiles, relatives (with consent), and WhatsApp alerts.
export default function NurseAgent({ user }) {
  const [patients, setPatients] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState(null); // patient being edited (copy)
  const [tab, setTab] = useState("rules");
  const [newName, setNewName] = useState("");
  const [rel, setRel] = useState({ name: "", phone: "", consent: false });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoaded(true);
      return;
    }
    fetch("/api/nurse")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setPatients(d.patients || []);
          setAlerts(d.alerts || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [user]);

  async function save(nextList) {
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/nurse", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patients: nextList }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save.");
      setPatients(data.patients);
      return data.patients;
    } catch (err) {
      setStatus(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function addPatient() {
    const name = newName.trim();
    if (!name) return;
    const p = newPatient(name);
    const saved = await save([...patients, p]);
    if (saved) {
      setNewName("");
      setDraft(p);
      setTab("rules");
    }
  }

  async function saveDraft() {
    const next = patients.map((p) => (p.id === draft.id ? draft : p));
    const saved = await save(next);
    if (saved) {
      setStatus("Saved.");
      setDraft(saved.find((p) => p.id === draft.id) || null);
    }
  }

  async function deletePatient(id) {
    if (!window.confirm("Delete this patient profile and its relatives? This cannot be undone.")) return;
    const saved = await save(patients.filter((p) => p.id !== id));
    if (saved) setDraft(null);
  }

  function addRelative() {
    if (!rel.name.trim() || !PHONE_OK.test(rel.phone.trim())) {
      setStatus("Enter a name and a valid phone number.");
      return;
    }
    if (!rel.consent) {
      setStatus("This relative must agree to receive alerts first.");
      return;
    }
    setDraft((d) => ({
      ...d,
      relatives: [...d.relatives, { name: rel.name.trim(), phone: rel.phone.trim(), consent: true }],
    }));
    setRel({ name: "", phone: "", consent: false });
    setStatus("");
  }

  async function sendTest() {
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/nurse/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: draft.id, medicine: "a test alert" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Alert failed.");
      const ok = data.results.filter((r) => r.state === "Delivered").length;
      setStatus(`Test sent to ${ok} of ${data.results.length} relatives.`);
      const d = await fetch("/api/nurse").then((r) => r.json());
      setAlerts(d.alerts || []);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <section className="na">
        <p className="na-kicker">Nurse Agent</p>
        <h1>Nurse Agent</h1>
        <p className="na-sub">Sign in to set up profiles and WhatsApp alerts for your relatives.</p>
      </section>
    );
  }
  if (!loaded) return <section className="na"><p className="na-sub">Loading…</p></section>;

  /* ---------- edit one patient ---------- */
  if (draft) {
    const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
    return (
      <section className="na">
        <p className="na-crumb">Nurse Agent / {draft.rx || "No prescription linked"}</p>
        <div className="na-edit-head">
          <div className="na-avatar-lg" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" /><path d="M5 21c0-4 3-6 7-6s7 2 7 6" /></svg>
          </div>
          <div>
            <h1>{draft.name}</h1>
            <p>{draft.relatives.length} relative{draft.relatives.length === 1 ? "" : "s"} can receive alerts</p>
          </div>
          <div className="na-edit-tools">
            <button type="button" className={`st-switch${draft.active ? " on" : ""}`} onClick={() => set({ active: !draft.active })} aria-pressed={draft.active}>
              {draft.active ? "ON · Active" : "OFF"}
            </button>
            <button type="button" className="btn" onClick={saveDraft} disabled={busy}>Save changes</button>
          </div>
        </div>

        <div className="na-tabs" role="tablist">
          {[["rules", "Rules & escalation"], ["contacts", "WhatsApp contacts"], ["history", "Alert history"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {tab === "rules" && (
          <div className="na-grid">
            <div className="na-card">
              <h3>Patient & prescription</h3>
              <div className="na-row2">
                <label className="na-field">Name<input value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
                <label className="na-field">Prescription note<input value={draft.rx} onChange={(e) => set({ rx: e.target.value })} placeholder="e.g. Dr. Rahman, Azithrocin" /></label>
              </div>
              <p className="na-label">Priority</p>
              <div className="na-seg" role="group" aria-label="Priority">
                {PRIORITIES.map((lvl) => (
                  <button key={lvl} type="button" className={draft.priority === lvl ? "on" : ""} onClick={() => set({ priority: lvl })}>{lvl}</button>
                ))}
              </div>
              <div className="na-row2" style={{ marginTop: 14 }}>
                <label className="na-field">
                  Alert after a missed dose
                  <select value={draft.alertAfter} onChange={(e) => set({ alertAfter: Number(e.target.value) })}>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>60 minutes</option>
                  </select>
                </label>
              </div>
              <div className="st-line">
                <span>Respect quiet hours (11:00 PM – 6:30 AM)</span>
                <button type="button" className={`st-switch${draft.quiet ? " on" : ""}`} onClick={() => set({ quiet: !draft.quiet })} aria-pressed={draft.quiet}>
                  {draft.quiet ? "ON" : "OFF"}
                </button>
              </div>
            </div>
            <div className="na-card">
              <h3>Agent instructions</h3>
              <textarea value={draft.instructions} onChange={(e) => set({ instructions: e.target.value })} rows={6} placeholder="Example: Check in softly first. Tell family on WhatsApp if the dose is still unconfirmed after 30 minutes." />
            </div>
          </div>
        )}

        {tab === "contacts" && (
          <div className="na-grid">
            <div className="na-card na-wide">
              <h3>Relatives who receive alerts</h3>
              {draft.relatives.length === 0 && <p>No relatives yet. Add someone below.</p>}
              {draft.relatives.map((r, i) => (
                <div key={i} className="na-contact">
                  <span className="na-wa" aria-hidden="true">W</span>
                  <strong>{r.name}</strong>
                  <small>{r.phone}</small>
                  <button type="button" className="na-link" onClick={() => set({ relatives: draft.relatives.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
            </div>
            <div className="na-card na-wide">
              <h3>Add a relative</h3>
              <div className="na-row3">
                <label className="na-field">Name<input value={rel.name} onChange={(e) => setRel({ ...rel, name: e.target.value })} /></label>
                <label className="na-field">WhatsApp number<input value={rel.phone} onChange={(e) => setRel({ ...rel, phone: e.target.value })} placeholder="+880 17XX-XXXXXX" /></label>
              </div>
              <label className="na-consent">
                <input type="checkbox" checked={rel.consent} onChange={(e) => setRel({ ...rel, consent: e.target.checked })} />
                This person agreed to receive WhatsApp alerts about missed doses.
              </label>
              <button type="button" className="btn ghost" onClick={addRelative}>Add relative</button>
              <p className="hint">Relatives are added to the profile when you press Save changes.</p>
            </div>
          </div>
        )}

        {tab === "history" && <AlertTable alerts={alerts.filter((a) => a.patient === draft.name)} />}

        {status && <p className="na-status-line" role="status">{status}</p>}

        <div className="na-foot">
          <div className="na-foot-l">
            <button type="button" className="btn ghost" onClick={sendTest} disabled={busy || draft.relatives.length === 0}>
              Send test alert
            </button>
            <button type="button" className="na-link" onClick={() => deletePatient(draft.id)}>Delete patient</button>
          </div>
          <button type="button" className="na-link" onClick={() => { setDraft(null); setStatus(""); }}>Back</button>
        </div>
      </section>
    );
  }

  /* ---------- overview ---------- */
  return (
    <section className="na">
      <p className="na-kicker">Active nurse profiles · {patients.filter((p) => p.active).length} patients monitored</p>
      <div className="na-head">
        <div>
          <h1>Nurse Agent</h1>
          <p className="na-sub">Missed-dose alerts and WhatsApp messages for the people you look after.</p>
        </div>
        <div className="na-head-btns">
          <input
            className="na-new-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New patient name"
            aria-label="New patient name"
            onKeyDown={(e) => e.key === "Enter" && addPatient()}
          />
          <button type="button" className="btn" onClick={addPatient} disabled={busy || !newName.trim()}>+ New patient</button>
        </div>
      </div>
      {status && <p className="na-status-line" role="status">{status}</p>}

      {patients.length === 0 ? (
        <p className="sv-empty">No patients yet. Add one to start receiving alerts.</p>
      ) : (
        <div className="na-patients">
          {patients.map((p) => (
            <article key={p.id} className="na-patient">
              <h3>{p.name}</h3>
              <p className="na-rx">{p.rx || "No prescription note"}</p>
              <p>Priority: <span className={p.priority === "Critical" ? "crit" : ""}>{p.priority}</span> · Alert after {p.alertAfter} min</p>
              <p>Notify: {p.relatives.length ? p.relatives.map((r) => r.name).join(", ") : "nobody yet"}</p>
              <div className="na-patient-f">
                <span className="na-status">● {p.active ? "Active" : "Paused"}</span>
                <button type="button" className="na-link" onClick={() => { setDraft(p); setTab("rules"); setStatus(""); }}>Edit</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="na-h2">Recent WhatsApp alerts</h2>
      <AlertTable alerts={alerts} />
    </section>
  );
}

function AlertTable({ alerts }) {
  if (alerts.length === 0) return <p className="sv-empty">No alerts sent yet.</p>;
  return (
    <div className="md-table-wrap">
      <table className="md-table">
        <thead>
          <tr><th>When</th><th>Patient</th><th>Medicine</th><th>Sent to</th><th>Status</th></tr>
        </thead>
        <tbody>
          {alerts.slice(0, 50).map((a, i) => (
            <tr key={i}>
              <td>{new Date(a.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
              <td>{a.patient}</td>
              <td>{a.medicine}</td>
              <td>{a.to}</td>
              <td><span className={`md-status${a.state === "Delivered" ? " on" : ""}`}>{a.state}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
