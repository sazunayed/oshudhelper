"use client";

import { useRef, useState } from "react";
import { PARSE_STEPS } from "@/lib/constants";
import { isValidParseResult, isValidIxResult } from "@/lib/validate";
import { isHeic } from "@/lib/image";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import HospitalLinks from "@/components/labs/HospitalLinks";
import Reminders from "@/components/reminders/Reminders";
import SearchPanel from "@/components/search/SearchPanel";
import ResultsBoundary from "@/components/common/ResultsBoundary";
import MedicineCard from "@/components/medicines/MedicineCard";
import MedicineEditor from "@/components/medicines/MedicineEditor";
import ScheduleView from "@/components/schedule/ScheduleView";
import LabTestRow from "@/components/labs/LabTestRow";

export default function Home() {
  const [preview, setPreview] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle | parsing | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [stepsDone, setStepsDone] = useState(0);
  const [openCards, setOpenCards] = useState({ 0: true });
  const [taken, setTaken] = useState({});
  const [reviewed, setReviewed] = useState({});
  const [ixState, setIxState] = useState("idle"); // idle | loading | done | error
  const [ixResult, setIxResult] = useState(null);
  const [ixError, setIxError] = useState("");
  const [meds, setMeds] = useState([]); // working copy the user can edit
  const [editing, setEditing] = useState(false);
  const [bnState, setBnState] = useState("idle"); // idle | loading | done | error
  const [bnResult, setBnResult] = useState(null);
  const [bnError, setBnError] = useState("");
  const [activeSec, setActiveSec] = useState("sec-medicines");
  const [searchOpen, setSearchOpen] = useState(false);
  const fileRef = useRef(null);

  function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    // Downscale to max 1600px JPEG before upload: keeps the request under
    // the serverless payload cap and uploads fast on mobile data.
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      try {
        const MAX = 1280;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setPreview(canvas.toDataURL("image/jpeg", 0.82));
      } catch {
        setError("Could not read that image.");
        setPhase("error");
        URL.revokeObjectURL(url);
        return;
      }
      URL.revokeObjectURL(url);
      setPhase("idle");
      setResult(null);
      setError("");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (!isHeic(f)) {
        setError("Could not read that image. Try a JPEG or PNG photo.");
        setPhase("error");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const b64 = String(reader.result).split(",")[1] || "";
        setPreview(`data:image/heic;base64,${b64}`);
        setPhase("idle");
        setResult(null);
        setError("");
      };
      reader.onerror = () => {
        setError("Could not read that image.");
        setPhase("error");
      };
      reader.readAsDataURL(f);
    };
    img.src = url;
  }

  async function parse() {
    if (!preview) return;
    setPhase("parsing");
    setStepsDone(0);
    const timer = setInterval(
      () => setStepsDone((n) => Math.min(n + 1, PARSE_STEPS.length)),
      700
    );
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: preview }),
      });
      const data = await res.json();
      clearInterval(timer);
      if (!res.ok) throw new Error(data.error || "Parse failed");
      if (!isValidParseResult(data)) {
        throw new Error(
          "That reading came back garbled. Please try again with a clearer photo."
        );
      }
      setStepsDone(PARSE_STEPS.length);
      setTimeout(() => {
        setResult(data);
        setMeds(data.medicines);
        setActiveSec("sec-medicines");
        setEditing(false);
        setBnState("idle");
        setBnResult(null);
        setOpenCards({ 0: true });
        setTaken({});
        setReviewed({});
        setIxResult(null);
        setIxState("idle");
        setIxError("");
        setPhase("done");
      }, 400);
    } catch (err) {
      clearInterval(timer);
      setError(err.message);
      setPhase("error");
    }
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setMeds([]);
    setEditing(false);
    setBnState("idle");
    setBnResult(null);
    setBnError("");
    setIxResult(null);
    setIxState("idle");
    setIxError("");
    setReviewed({});
    setPhase("idle");
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  // Logo / home: back to the upload (input) screen
  function goHome() {
    setSearchOpen(false);
    if (phase !== "idle") reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const takenCount = Object.values(taken).filter(Boolean).length;

  /* ---------- drug interaction check ---------- */
  async function checkInteractions() {
    if (!result) return;
    setIxState("loading");
    setIxError("");
    try {
      const res = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicines: meds.map((m) => ({
            name: m.name,
            strength: m.strength,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check failed");
      if (!isValidIxResult(data)) {
        throw new Error("That check came back garbled. Please try again.");
      }
      setIxResult(data);
      setIxState("done");
    } catch (err) {
      setIxError(err.message);
      setIxState("error");
    }
  }

  /* ---------- edit before schedule ---------- */
  function clearDerived() {
    setIxState("idle");
    setIxResult(null);
    setIxError("");
    setBnState("idle");
    setBnResult(null);
    setBnError("");
  }
  function updateMed(i, patch) {
    setMeds((list) =>
      list.map((m, idx) => (idx === i ? { ...m, ...patch, edited: true } : m))
    );
    clearDerived();
  }
  function removeMed(i) {
    setMeds((list) => list.filter((_, idx) => idx !== i));
    setTaken({});
    clearDerived();
  }
  function addMed() {
    setMeds((list) => [
      ...list,
      {
        name: "",
        strength: null,
        schedule_raw: "",
        schedule: { morning: "none", noon: "none", night: "none" },
        instruction_note: null,
        duration: null,
        confidence: null,
        edited: true,
      },
    ]);
    clearDerived();
  }
  function finishEditing() {
    // Blank rows (no name) are dropped so they never reach the schedule or checks.
    setMeds((list) => list.filter((m) => m.name && m.name.trim()));
    setTaken({});
    setEditing(false);
    clearDerived();
  }

  /* ---------- Bangla plain-language explanations ---------- */
  async function explainInBangla() {
    if (meds.length === 0) return;
    setBnState("loading");
    setBnError("");
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicines: meds.map((m) => ({
            name: m.name,
            strength: m.strength,
            schedule_raw: m.schedule_raw,
            schedule: m.schedule,
            instruction_note: m.instruction_note,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Explanation failed");
      if (!data || !Array.isArray(data.explanations)) {
        throw new Error("That explanation came back garbled. Please try again.");
      }
      setBnResult(data.explanations);
      setBnState("done");
    } catch (err) {
      setBnError(err.message);
      setBnState("error");
    }
  }

  const navSections = result
    ? [
        { id: "sec-medicines", label: "Medicines", icon: "pill" },
        result.uncertain_spans?.length
          ? { id: "sec-review", label: "Check", icon: "eye" }
          : null,
        { id: "sec-schedule", label: "Schedule", icon: "clock" },
        { id: "sec-reminders", label: "Alarms", icon: "bell" },
        { id: "sec-explain", label: "Explain", icon: "book" },
        { id: "sec-safety", label: "Safety", icon: "shield" },
        result.lab_tests?.length
          ? { id: "sec-labs", label: "Labs", icon: "flask" }
          : null,
      ].filter(Boolean)
    : [];

  return (
    <div className={`wrap${phase === "done" ? " wide" : ""}${phase === "idle" || phase === "parsing" ? " has-bar" : ""}`}>
      <Header
        showNav={phase === "done" && !!result}
        sections={navSections}
        activeSection={activeSec}
        onSelectSection={setActiveSec}
        onHome={goHome}
        homeDisabled={phase === "parsing"}
        onToggleSearch={() => setSearchOpen((o) => !o)}
        onScanAgain={reset}
      />

      {searchOpen && (
        <SearchPanel medicines={meds} onClose={() => setSearchOpen(false)} />
      )}

      {phase !== "done" && !preview && (
        <section className="hero">
          <p className="kicker">Prescription reader — Bangladesh</p>
          <h1>
            Read your <em>prescription</em> in seconds.
          </h1>
          <p>
            Take a photo of a handwritten prescription. Oshudh lists each
            medicine with its dose schedule and sets dose alarms.
          </p>
        </section>
      )}

      {phase !== "done" && preview && (
        <section className="chat">
          <p>Hi, I’m Oshudh.</p>
          <p>
            Send me a photo of a handwritten prescription. I’ll list each
            medicine with its dose schedule and set dose alarms.
          </p>
          {phase === "parsing" && preview && (
            <>
              <img className="chat-photo" src={preview} alt="Your prescription" />
              <p className="chat-reading" role="status">Reading your document…</p>
            </>
          )}
        </section>
      )}

      {phase === "idle" && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onFile}
            hidden
          />
          <div className="ask-bar">
            {preview && (
              <div className="ask-thumb">
                {preview.startsWith("data:image/heic") ? (
                  <span>HEIC</span>
                ) : (
                  <img src={preview} alt="Attached prescription" />
                )}
                <button onClick={reset} aria-label="Remove photo">×</button>
              </div>
            )}
            <div
              className="ask-text"
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter") fileRef.current?.click();
              }}
            >
              {preview ? "Tap the arrow to read it…" : "Take a photo or choose one…"}
            </div>
            <div className="ask-row">
              <button
                className="ask-plus"
                onClick={() => fileRef.current?.click()}
                aria-label="Choose a prescription photo"
                title="Choose a photo"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              <button
                className="ask-send"
                disabled={!preview}
                onClick={parse}
                aria-label="Read my prescription"
                title="Read my prescription"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              </button>
            </div>
          </div>
        </>
      )}

      {phase === "error" && (
        <>
          <p style={{ marginTop: 24, color: "var(--red)" }}>{error}</p>
          <button className="btn ghost wide" onClick={reset}>
            Try again
          </button>
        </>
      )}

      {phase === "done" && result && (
        <ResultsBoundary>
        <div className="split">
          <aside className="split-left">
            <div className="rx-panel">
              <p className="rx-label">Your prescription</p>
              {preview && preview.startsWith("data:image/heic") ? (
                <p className="hint" style={{ margin: 0 }}>
                  HEIC photo scanned. A preview is not shown in this browser.
                </p>
              ) : (
                preview && <img src={preview} alt="Scanned prescription" />
              )}
            </div>
          </aside>
        <div className="results split-right">
          <div id="feature-body" />
          {result.demo && (
            <p className="demo-notice">
              Demo mode — showing sample medicines, not your prescription.
              Live AI reading activates with an API key.
            </p>
          )}
          <div hidden={activeSec !== "sec-medicines"}>
          <h2 className="section-title" id="sec-medicines">Medicines found · {meds.length}</h2>
          {editing ? (
            <>
              <p className="hint" style={{ marginTop: 0 }}>
                Fix any name, strength or dose that is wrong. Leave a slot
                empty for no dose. Press Done to update the schedule and
                checks.
              </p>
              {meds.map((m, i) => (
                <MedicineEditor
                  key={i}
                  med={m}
                  index={i}
                  onChange={updateMed}
                  onRemove={removeMed}
                />
              ))}
              <button className="btn ghost" onClick={addMed}>
                + Add medicine
              </button>
              <button className="btn" onClick={finishEditing}>
                Done
              </button>
            </>
          ) : (
            <>
              <button
                className="btn ghost edit-btn"
                onClick={() => setEditing(true)}
              >
                Edit medicines
              </button>
              {meds.map((m, i) => (
                <div className="fade-up" style={{ animationDelay: `${i * 70}ms` }} key={i}>
                  <MedicineCard
                    med={m}
                    index={i}
                    open={!!openCards[i]}
                    onToggle={() => setOpenCards((o) => ({ ...o, [i]: !o[i] }))}
                  />
                </div>
              ))}
            </>
          )}

          </div>
          <div hidden={activeSec !== "sec-review"}>
          {result.uncertain_spans?.length > 0 && (
            <>
              <h2 className="section-title" id="sec-review">Needs your eyes</h2>
              <p className="hint" style={{ marginTop: 0 }}>
                The AI wasn't sure about these. Compare with the photo,
                then tap to mark each one checked.
              </p>
              <ul className="review-list">
                {result.uncertain_spans.map((s, i) => (
                  <li key={i}>
                    <button
                      className={`review${reviewed[i] ? " done" : ""}`}
                      onClick={() =>
                        setReviewed((r) => ({ ...r, [i]: !r[i] }))
                      }
                    >
                      <span className="dose-check">
                        {reviewed[i] ? "✓" : ""}
                      </span>
                      <span>{s}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          </div>
          <div hidden={activeSec !== "sec-schedule"}>
          <h2 className="section-title" id="sec-schedule">
            Today's schedule
            {takenCount > 0 && (
              <span className="taken-count">
                {takenCount} taken
              </span>
            )}
          </h2>
          <ScheduleView
            medicines={meds}
            taken={taken}
            onToggleDose={(key) => setTaken((t) => ({ ...t, [key]: !t[key] }))}
          />
          <p className="hint">Tap a dose to mark it taken.</p>
          <button className="btn ghost" onClick={() => window.print()}>
            Print schedule
          </button>

          </div>
          <div hidden={activeSec !== "sec-reminders"}>
          <h2 className="section-title" id="sec-reminders">Dose reminders</h2>
          <Reminders
            medicines={meds}
            onAlarm={() => {
              setActiveSec("sec-reminders");
              requestAnimationFrame(() => {
                const el = document.getElementById("feature-body");
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              });
            }}
          />

          </div>
          <div hidden={activeSec !== "sec-explain"}>
          <h2 className="section-title" id="sec-explain">What each medicine is for</h2>
          {bnState !== "done" && (
            <>
              <p className="hint" style={{ marginTop: 0 }}>
                Plain-language notes in Bangla. They explain the medicine and
                repeat your schedule. They never change a dose.
              </p>
              <button
                className="btn ghost"
                onClick={explainInBangla}
                disabled={bnState === "loading" || meds.length === 0}
              >
                {bnState === "loading"
                  ? "লেখা হচ্ছে… Writing notes"
                  : "বাংলায় ব্যাখ্যা — Explain in Bangla"}
              </button>
            </>
          )}
          {bnState === "error" && (
            <p style={{ color: "var(--red)", fontSize: 14 }}>{bnError}</p>
          )}
          {bnState === "done" && bnResult && (
            <>
              {bnResult.map((item, i) =>
                item && item.text ? (
                  <div className="med-note" key={i}>
                    <strong>{item.name}</strong>
                    <p>{item.text}</p>
                  </div>
                ) : null
              )}
              <p className="hint">AI-written. Verify with your pharmacist.</p>
            </>
          )}

          </div>
          <div hidden={activeSec !== "sec-safety"}>
          <h2 className="section-title" id="sec-safety">Safety check</h2>
          {ixState === "idle" && (
            <>
              <p className="hint" style={{ marginTop: 0 }}>
                Check these medicines against each other for known interactions.
              </p>
              <button className="btn ghost" onClick={checkInteractions}>
                Check drug interactions
              </button>
            </>
          )}
          {ixState === "loading" && (
            <div className="parsing" style={{ padding: "24px 0" }}>
              <div className="spinner" />
              <p className="hint">Checking known interactions…</p>
            </div>
          )}
          {ixState === "error" && (
            <>
              <p style={{ color: "var(--red)", fontSize: 14 }}>{ixError}</p>
              <button className="btn ghost" onClick={checkInteractions}>
                Try again
              </button>
            </>
          )}
          {ixState === "done" && ixResult && (
            ixResult.interactions.length === 0 ? (
              <p className="med-note">
                {ixResult.deterministic_only
                  ? "Full check could not run. This does not mean these medicines are safe together. Ask your pharmacist."
                  : "No known interactions found among these medicines."}
              </p>
            ) : (
              <ul className="ix-list">
                {ixResult.interactions.map((ix, i) => (
                  <li key={i} className={`ix sev-${ix.severity}`}>
                    <span className="ix-sev">{ix.severity}</span>
                    <div>
                      <strong>{ix.drugs.join(" + ")}</strong>
                      <p>{ix.effect}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}
          {ixState === "done" && (
            <p className="hint">
              {ixResult?.deterministic_only
                ? "Only a small built-in list was checked (no AI). Always verify with your pharmacist."
                : "AI-suggested. Always verify with your pharmacist."}
            </p>
          )}

          </div>
          <div hidden={activeSec !== "sec-labs"}>
          {result.lab_tests?.length > 0 && (
            <>
              <h2 className="section-title" id="sec-labs">
                Lab tests · {result.lab_tests.length}
              </h2>
              <p className="hint" style={{ marginTop: 0 }}>
                Tap a test for typical prices and where to get it cheaper.
              </p>
              {result.lab_tests.map((t, i) => (
                <LabTestRow key={i} name={t} index={i} />
              ))}
              <p className="hint">
                Typical private-lab prices in Dhaka; they change often and
                vary by branch. Government hospitals are usually the cheapest.
                Call ahead to confirm.
              </p>
              <HospitalLinks />
            </>
          )}

          </div>
          <div className="print-only">
            <h2>Oshudh medicine schedule</h2>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Morning</th>
                  <th>Noon</th>
                  <th>Night</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {meds.map((m, i) => (
                  <tr key={i}>
                    <td>
                      {m.name} {m.strength || ""}
                    </td>
                    <td>{(m.schedule || {}).morning || "none"}</td>
                    <td>{(m.schedule || {}).noon || "none"}</td>
                    <td>{(m.schedule || {}).night || "none"}</td>
                    <td>{m.instruction_note || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Verify with your pharmacist. Not medical advice.</p>
          </div>

          <div className="disclaimer">
            <strong>Important</strong>
            AI can misread handwriting. Verify every medicine with your
            pharmacist before taking anything. This is not medical advice.
          </div>
          {/* Sits right under the note; sticks to the bottom edge on long pages. */}
          <div className="fab-row">
            <button
              className="fab-inline"
              onClick={reset}
              aria-label="Scan another prescription"
              title="Scan another prescription"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>
        </div>
        </div>
        </ResultsBoundary>
      )}

      <Footer />
    </div>
  );
}
