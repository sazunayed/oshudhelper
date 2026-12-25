"use client";

import { useEffect } from "react";

// Confirmation before signing out.
export default function LogoutDialog({ open, user, onCancel, onConfirm, busy }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open || !user) return null;
  const who = user.name || user.email.split("@")[0];

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal logout-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Log out"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="logout-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" />
          </svg>
        </span>
        <h2>Log out of Oshudh?</h2>
        <p>
          Your saved prescriptions stay in your account. You can sign back in
          anytime.
        </p>
        <div className="logout-who">
          <span className="sb-avatar" aria-hidden="true">{who.charAt(0).toUpperCase()}</span>
          <div>
            <strong>{who}</strong>
            <small>{user.email}</small>
          </div>
        </div>
        <div className="logout-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={onConfirm} disabled={busy}>
            {busy ? "Logging out…" : "Log out"}
          </button>
        </div>
      </div>
    </div>
  );
}
