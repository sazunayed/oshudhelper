import Confidence from "@/components/medicines/Confidence";
import { CONF_WHY, SLOT_BN } from "@/lib/constants";

export default function MedicineCard({ med, index, open, onToggle }) {
  const schedule = med.schedule || {};
  const slots = [
    { key: "morning", label: "Morning" },
    { key: "noon", label: "Noon" },
    { key: "night", label: "Night" },
  ];
  return (
    <div className={`med${open ? " open" : ""}`}>
      <button className="med-head" onClick={onToggle} aria-expanded={open}>
        <span className="med-index">{String(index + 1).padStart(2, "0")}</span>
        <span>
          <span className="med-name">
            {med.name} <span className="med-strength">{med.strength}</span>
          </span>
          <span className="med-sub">
            {slots
              .filter((s) => schedule[s.key] && schedule[s.key] !== "none")
              .map((s) => `${s.label}: ${schedule[s.key]}`)
              .join("  ·  ")}
          </span>
        </span>
        <span className="med-right">
          {med.edited ? (
            <span className="conf edited">you</span>
          ) : (
            <Confidence level={med.confidence} />
          )}
          <span className="chev">{open ? "▾" : "▸"}</span>
        </span>
      </button>
      <div className="med-body">
        <div className="med-body-in">
          <div className="slots">
            {slots.map((s) => {
              const val = schedule[s.key];
              const on = val && val !== "none";
              return (
                <span key={s.key} className={`slot${on ? " on" : ""}`}>
                  {s.label}
                  <span className="slot-bn">{SLOT_BN[s.key]}</span>
                  {on ? `: ${val}` : ""}
                </span>
              );
            })}
          </div>
          <dl className="med-facts">
            <div>
              <dt>As written</dt>
              <dd className="mono">{med.schedule_raw}</dd>
            </div>
            {med.instruction_note && (
              <div>
                <dt>Note</dt>
                <dd>{med.instruction_note}</dd>
              </div>
            )}
            {med.duration && (
              <div>
                <dt>Duration</dt>
                <dd>{med.duration}</dd>
              </div>
            )}
            {!med.edited && (
              <div>
                <dt>Confidence</dt>
                <dd>{CONF_WHY[med.confidence] || med.confidence}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}
