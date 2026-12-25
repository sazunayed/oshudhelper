"use client";

import { useState } from "react";

const THIRTY_DAYS = 30 * 24 * 3600 * 1000;
const TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "done", label: "Completed" },
];

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

// "Active" = saved in the last 30 days; older ones count as "Completed".
function isActive(item) {
  return Date.now() - new Date(item.savedAt).getTime() < THIRTY_DAYS;
}

export default function SavedView({ saved, isDemo, onOpen, onScan, onDelete }) {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");

  const activeCount = saved.filter(isActive).length;
  const counts = { all: saved.length, active: activeCount, done: saved.length - activeCount };
  const needle = q.trim().toLowerCase();

  const shown = saved
    .filter((s) => (tab === "all" ? true : tab === "active" ? isActive(s) : !isActive(s)))
    .filter(
      (s) =>
        !needle ||
        (s.doctor || "").toLowerCase().includes(needle) ||
        fmtDate(s.savedAt).toLowerCase().includes(needle) ||
        s.medicines.some((m) => m.name.toLowerCase().includes(needle))
    );

  return (
    <section className="sv">
      <div className="sv-head">
        <div>
          <p className="sv-kicker">Prescription archive — Bangladesh</p>
          <h1>Saved prescriptions</h1>
          <p className="sv-sub">
            {saved.length} scanned prescriptions · {activeCount} active dose schedules
          </p>
        </div>
        <button type="button" className="sv-scan" onClick={onScan}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Scan prescription
        </button>
      </div>

      {isDemo && (
        <p className="demo-banner">
          Demo data. Sign in and save a prescription to see your own here.
        </p>
      )}

      {saved.length > 0 && (
        <>
          <label className="sv-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              placeholder="Search by doctor, medicine, or date…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <div className="sv-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? "on" : ""}
                onClick={() => setTab(t.id)}
              >
                {t.label} ({counts[t.id]})
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="sv-empty">Nothing matches.</p>
          ) : (
            <div className="sv-grid">
              {shown.map((item) => {
                const on = isActive(item);
                const n = item.medicines.length;
                return (
                  <article key={item.id} className="sv-card">
                    <div className="sv-thumb" aria-hidden="true">
                      <span>Rx</span>
                      {[90, 70, 82, 55].map((w, i) => (
                        <i key={i} style={{ width: `${w}%` }} />
                      ))}
                    </div>
                    <div className="sv-body">
                      <h3>{item.doctor || fmtDate(item.savedAt)}</h3>
                      <p className="sv-meta">
                        {item.hospital ? `${item.hospital} · ` : ""}
                        {fmtDate(item.savedAt)}
                      </p>
                      <p className="sv-meds">
                        {item.medicines.map((m) => `${m.name} ${m.strength || ""}`.trim()).join(", ")}
                      </p>
                      <p className={`sv-status${on ? " on" : ""}`}>
                        {on ? "Active alarms" : "Completed"} · {n} medicine{n === 1 ? "" : "s"}
                      </p>
                      <button type="button" className="sv-view" onClick={() => onOpen(item)}>
                        View schedule →
                      </button>
                      {!item.demo && onDelete && (
                        <button type="button" className="sv-del" onClick={() => onDelete(item.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
