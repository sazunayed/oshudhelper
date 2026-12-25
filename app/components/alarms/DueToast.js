"use client";

// Shown on any screen when a dose is due. Works while the tab is open.
export default function DueToast({ items, onTaken, onDismiss }) {
  if (!items.length) return null;
  return (
    <div className="due-toast" role="alert">
      <p className="due-k">Dose due</p>
      {items.slice(0, 3).map((it) => (
        <div key={it.key} className="due-row">
          <div>
            <strong>{it.name}</strong>
            <small>{it.dose}</small>
          </div>
          <button type="button" className="btn" onClick={() => onTaken(it.key)}>Taken</button>
        </div>
      ))}
      <button type="button" className="due-x" onClick={onDismiss} aria-label="Dismiss">×</button>
    </div>
  );
}
