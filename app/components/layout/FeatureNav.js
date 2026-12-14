"use client";

import { NavIcon, goToFeature } from "@/components/layout/nav-icons";

// Sticky strip of icon buttons. Each button shows one feature at a time.
// `sections` is built by the page, so only sections that exist show up.
export default function FeatureNav({ sections, active, onSelect }) {
  return (
    <nav className="feature-nav" aria-label="Jump to a section">
      {sections.map((s) => (
        <button
          key={s.id}
          className={s.id === active ? "on" : ""}
          aria-pressed={s.id === active}
          onClick={() => goToFeature(s.id, onSelect)}
          title={s.label}
        >
          <span className="nav-ico">
            <NavIcon name={s.icon} />
          </span>
          <span className="nav-lbl">{s.label}</span>
        </button>
      ))}
    </nav>
  );
}
