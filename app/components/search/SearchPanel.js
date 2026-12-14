"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";

export default function SearchPanel({ medicines, onClose }) {
  const [wide, setWide] = useState(false);
  const [medQuery, setMedQuery] = useState("");
  const [medSubmitted, setMedSubmitted] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // only the drawer scrolls
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  return createPortal(
    <div className="sd-backdrop" onClick={onClose}>
      <aside
        className={`sd${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sd-head">
          <h2>Search</h2>
          <div className="sd-tools">
            <button className="am-link sd-size" onClick={() => setWide((w) => !w)}>
              {wide ? "Make smaller" : "Make bigger"}
            </button>
            <button className="sp-close" onClick={onClose} aria-label="Close search">
              ×
            </button>
          </div>
        </div>

        <div className="sd-block">
          <h3>Medicine</h3>
          <form
            className="sp-form"
            onSubmit={(e) => {
              e.preventDefault();
              setMedSubmitted(medQuery.trim());
            }}
          >
            <input
              className="sp-input"
              placeholder="Medicine name, for example Napa"
              value={medQuery}
              maxLength={60}
              onChange={(e) => setMedQuery(e.target.value)}
              aria-label="Medicine name"
            />
            <button className="sp-go" type="submit" disabled={!medQuery.trim()}>
              Search
            </button>
          </form>
          {medSubmitted && (
            <p className="am-note">
              Showing pharmacies below. Call to ask if they have {medSubmitted}.
            </p>
          )}
        </div>

        <div className="sd-block">
          <h3>Pharmacy near me</h3>
          <PharmacyFinder
            medicines={medSubmitted ? [{ name: medSubmitted }] : medicines || []}
            autoStart={medSubmitted}
          />
        </div>
      </aside>
    </div>,
    document.body
  );
}
