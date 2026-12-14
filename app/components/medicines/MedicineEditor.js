import { SLOT_KEYS } from "@/lib/constants";

export default function MedicineEditor({ med, index, onChange, onRemove }) {
  const s = med.schedule || {};
  return (
    <div className="edit-row">
      <div className="edit-top">
        <span className="med-index">{String(index + 1).padStart(2, "0")}</span>
        <input
          className="edit-in"
          aria-label="Medicine name"
          placeholder="Medicine name"
          value={med.name || ""}
          onChange={(e) => onChange(index, { name: e.target.value })}
        />
        <input
          className="edit-in small"
          aria-label="Strength"
          placeholder="Strength"
          value={med.strength || ""}
          onChange={(e) => onChange(index, { strength: e.target.value || null })}
        />
      </div>
      <div className="edit-slots">
        {SLOT_KEYS.map((k) => (
          <label key={k}>
            <span>{k}</span>
            <input
              className="edit-in"
              placeholder="no dose"
              value={s[k] && s[k] !== "none" ? s[k] : ""}
              onChange={(e) =>
                onChange(index, {
                  schedule: { ...s, [k]: e.target.value.trim() ? e.target.value : "none" },
                })
              }
            />
          </label>
        ))}
      </div>
      <button className="edit-remove" onClick={() => onRemove(index)}>
        Remove
      </button>
    </div>
  );
}
