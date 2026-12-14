import { SLOT_BN } from "@/lib/constants";

export default function ScheduleView({ medicines, taken, onToggleDose }) {
  const buckets = [
    { key: "morning", label: "Morning" },
    { key: "noon", label: "Noon" },
    { key: "night", label: "Night" },
  ];
  return (
    <div className="sched">
      {buckets.map((b) => {
        const items = medicines
          .map((m, i) => ({ m, i }))
          .filter(
            ({ m }) =>
              (m.schedule || {})[b.key] && (m.schedule || {})[b.key] !== "none"
          );
        if (!items.length) return null;
        const allTaken = items.every(({ m, i }) => taken[`${i}-${b.key}`]);
        return (
          <div className={`sched-row${allTaken ? " done" : ""}`} key={b.key}>
            <div className="sched-time">
              {b.label}
              <span className="slot-bn big">{SLOT_BN[b.key]}</span>
            </div>
            <div className="sched-meds">
              {items.map(({ m, i }) => {
                const key = `${i}-${b.key}`;
                const isTaken = !!taken[key];
                return (
                  <button
                    key={key}
                    className={`dose${isTaken ? " taken" : ""}`}
                    onClick={() => onToggleDose(key)}
                  >
                    <span className="dose-check">{isTaken ? "✓" : ""}</span>
                    <span>
                      <strong>
                        {m.name} {m.strength}
                      </strong>{" "}
                      — {(m.schedule || {})[b.key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
