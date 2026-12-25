"use client";

// One medicine in the scan summary: name, schedule, and an alarm chip.
export default function SummaryCard({ med, onEdit }) {
  const sched = med.schedule || {};
  const hasMorning = sched.morning && sched.morning !== "none";
  const meta = [
    med.schedule_raw,
    med.instruction_note,
    med.duration,
  ].filter(Boolean).join(" · ");
  const alarmTime = hasMorning ? "8:00 AM" : sched.noon && sched.noon !== "none" ? "2:00 PM" : "8:00 PM";

  return (
    <article className="sum-card">
      <div className="sum-main">
        <h3>
          {med.name} <span>{med.strength}</span>
        </h3>
        <p>{meta || "Schedule as written"}</p>
        {med.confidence && med.confidence !== "high" && (
          <small className="sum-conf">Check this one: {med.confidence} confidence</small>
        )}
      </div>
      <span className="sum-alarm">Alarm {alarmTime}</span>
      {onEdit && (
        <button type="button" className="sum-edit" onClick={onEdit} aria-label={`Edit ${med.name}`}>
          Edit
        </button>
      )}
    </article>
  );
}
