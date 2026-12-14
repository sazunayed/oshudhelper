"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";

// Opened from the map icon in the top bar. Shows every pharmacy near the user.
export default function PharmacyPanel({ medicines, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="sd-backdrop" onClick={onClose}>
      <aside
        className="sd"
        role="dialog"
        aria-modal="true"
        aria-label="Pharmacies near you"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sd-head">
          <h2>Pharmacies</h2>
          <div className="sd-tools">
            <button className="sp-close" onClick={onClose} aria-label="Close pharmacies">
              ×
            </button>
          </div>
        </div>
        <div className="sd-block">
          <PharmacyFinder medicines={medicines} />
        </div>
      </aside>
    </div>,
    document.body
  );
}
