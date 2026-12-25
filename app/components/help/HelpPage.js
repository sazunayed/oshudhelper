"use client";

import { useState } from "react";
import { HELP_FAQ } from "@/lib/demo";

export default function HelpPage() {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const faq = HELP_FAQ.filter((f) => !needle || f.q.toLowerCase().includes(needle) || f.a.toLowerCase().includes(needle));

  return (
    <section className="hp">
      <p className="hp-kicker">Support & data safety</p>
      <h1>Help & Privacy</h1>
      <p className="hp-sub">Guides for scanning prescriptions, dose alarms, and how your health data is handled.</p>

      <label className="sv-search hp-search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          placeholder="Search help topics or privacy questions…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      <div className="hp-cards">
        <div className="hp-card">
          <span className="hp-ico ok" aria-hidden="true">✓</span>
          <h3>Your photo is not kept</h3>
          <p>Prescription photos are processed to read the medicines and then discarded. Only the medicine list is kept, and only if you save it.</p>
        </div>
        <div className="hp-card">
          <span className="hp-ico" aria-hidden="true">i</span>
          <h3>Medical notice</h3>
          <p>Always confirm extracted medicine names and doses with a licensed doctor or pharmacist before taking anything.</p>
        </div>
      </div>

      <h2 className="hp-h2">Frequently asked questions</h2>
      <div className="hp-faq">
        {faq.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
        {faq.length === 0 && <p className="md-empty">No questions match.</p>}
      </div>

      <div className="hp-links">
        <span>Still need help?</span>
        {process.env.NEXT_PUBLIC_SUPPORT_EMAIL ? (
          <a className="btn ghost" href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL}`}>Contact support</a>
        ) : (
          <button type="button" className="btn ghost" disabled title="Set NEXT_PUBLIC_SUPPORT_EMAIL to enable">
            Contact support
          </button>
        )}
        <a className="btn ghost" href="/privacy">Privacy Policy</a>
        <a className="btn ghost" href="/terms">Terms</a>
      </div>
    </section>
  );
}
