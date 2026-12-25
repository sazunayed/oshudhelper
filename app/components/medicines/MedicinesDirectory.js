"use client";

import { useMemo, useState } from "react";

const TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "done", label: "Completed" },
];

// Flattens saved prescriptions into one row per medicine.
export default function MedicinesDirectory({ prescriptions, isDemo }) {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const now = Date.now();
    const out = [];
    prescriptions.forEach((p) => {
      const active = now - new Date(p.savedAt).getTime() < 30 * 24 * 3600 * 1000;
      p.medicines.forEach((m, i) => {
        out.push({
          key: `${p.id}-${i}`,
          name: `${m.name} ${m.strength || ""}`.trim(),
          schedule: m.schedule_raw || "—",
          timing: m.instruction_note || "—",
          duration: m.duration || "Ongoing",
          active,
          source: p.doctor || "Scanned prescription",
        });
      });
    });
    return out;
  }, [prescriptions]);

  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) => (tab === "all" ? true : tab === "active" ? r.active : !r.active))
    .filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.source.toLowerCase().includes(needle));

  const activeCount = rows.filter((r) => r.active).length;
  const counts = { all: rows.length, active: activeCount, done: rows.length - activeCount };

  return (
    <section className="md">
      <p className="md-kicker">Active medication list</p>
      <h1>Medicines</h1>
      <p className="md-sub">
        {activeCount} active medicines · tracked across {prescriptions.length} prescriptions
      </p>
      {isDemo && <p className="demo-banner">Demo data. Medicines come from your saved prescriptions.</p>}

      {rows.length === 0 ? (
        <p className="md-empty">No medicines yet. Save a prescription to see its medicines here.</p>
      ) : (
        <>
          <label className="sv-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              placeholder="Search medicine or doctor…"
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
          <div className="md-table-wrap">
            <table className="md-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Schedule</th>
                  <th>Timing</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.key}>
                    <td>
                      <strong>{r.name}</strong>
                      <small>{r.source}</small>
                    </td>
                    <td className="mono">{r.schedule}</td>
                    <td>{r.timing}</td>
                    <td>{r.duration}</td>
                    <td>
                      <span className={`md-status${r.active ? " on" : ""}`}>
                        {r.active ? "Active" : "Completed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <p className="md-empty">Nothing matches.</p>}
          </div>
        </>
      )}
    </section>
  );
}
