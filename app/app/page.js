"use client";

import { useEffect, useRef, useState } from "react";
import { PARSE_STEPS } from "@/lib/constants";
import { isValidParseResult, isValidIxResult } from "@/lib/validate";
import { isHeic } from "@/lib/image";
import { DEMO_SAVED } from "@/lib/demo";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import Sidebar from "@/components/layout/Sidebar";
import FeatureNav from "@/components/layout/FeatureNav";
import HospitalLinks from "@/components/labs/HospitalLinks";
import Reminders from "@/components/reminders/Reminders";
import PharmacyPanel from "@/components/pharmacy/PharmacyPanel";
import PharmacyPage from "@/components/pharmacy/PharmacyPage";
import ResultsBoundary from "@/components/common/ResultsBoundary";
import MedicineEditor from "@/components/medicines/MedicineEditor";
import SummaryCard from "@/components/medicines/SummaryCard";
import MedicinesDirectory from "@/components/medicines/MedicinesDirectory";
import ScheduleView from "@/components/schedule/ScheduleView";
import LabTestRow from "@/components/labs/LabTestRow";
import AuthPage from "@/components/auth/AuthPage";
import LogoutDialog from "@/components/auth/LogoutDialog";
import SavedView from "@/components/saved/SavedView";
import DoseAlarms, { buildAlarms } from "@/components/alarms/DoseAlarms";
import DueToast from "@/components/alarms/DueToast";
import SettingsPage from "@/components/settings/SettingsPage";
import HelpPage from "@/components/help/HelpPage";
import NurseAgent from "@/components/nurse/NurseAgent";

// Only the medicine fields are saved to an account (never the photo).
function toSavedMed(m) {
  return {
    name: m.name,
    strength: m.strength ?? null,
    schedule_raw: m.schedule_raw ?? "",
    schedule: m.schedule ?? {},
    instruction_note: m.instruction_note ?? null,
    duration: m.duration ?? null,
    confidence: m.confidence ?? null,
  };
}

const AUTH_MESSAGES = {
  google_not_configured: "Google sign-in is not set up on this server yet.",
  google_cancelled: "Google sign-in was cancelled.",
  google_unverified: "Google did not confirm this email address.",
  google_failed: "Google sign-in failed. Please try again.",
  google_email_in_use: "This email already has a password account. Sign in with your email and password.",
  apple_email_in_use: "This email already has a password account. Sign in with your email and password.",
  apple_not_configured: "Apple sign-in is not set up on this server yet.",
  apple_cancelled: "Apple sign-in was cancelled.",
  apple_unverified: "Apple did not confirm this email address.",
  apple_failed: "Apple sign-in failed. Please try again.",
};

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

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
  const [pharmOpen, setPharmOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [saved, setSaved] = useState([]); // the signed-in user's saved prescriptions
  const [drawerOpen, setDrawerOpen] = useState(false); // mobile sidebar
  const [sbCollapsed, setSbCollapsed] = useState(false);
  const [view, setView] = useState("home");
  // home | saved | alarms | medicines | pharmacies | nurse | settings | help | signin | signup
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  const [saveError, setSaveError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [doses, setDoses] = useState({}); // alarm key -> { taken, enabled, alerted, snoozedUntil }
  const [dueNow, setDueNow] = useState([]);
  const fileRef = useRef(null);

  // Demo prescriptions fill the screens until the user has saved their own.
  const isDemo = saved.length === 0;
  const displaySaved = isDemo ? DEMO_SAVED : saved;

  /* ---------- accounts and saved prescriptions ---------- */
  async function loadSavedList() {
    try {
      const res = await fetch("/api/prescriptions");
      if (!res.ok) return;
      const data = await res.json();
      setSaved(Array.isArray(data.items) ? data.items : []);
    } catch {}
  }

  // Restore the session on first load, if the cookie is still valid.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (cancelled || !data.user) return;
        setUser(data.user);
        loadSavedList();
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function onSignedIn(u) {
    setUser(u);
    setAuthNotice("");
    setView("home");
    loadSavedList();
  }

  async function signOut() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setLoggingOut(false);
    setLogoutOpen(false);
    setUser(null);
    setSaved([]);
    setDoses({});
    setSaveState("idle");
    setView("home");
  }

  async function saveProfile(profile) {
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not save.");
    setUser(data.user);
  }

  async function saveCurrent() {
    if (!meds.length) return;
    if (!user) {
      setAuthNotice("Sign in to save prescriptions to your account.");
      setView("signin");
      return;
    }
    setSaveState("saving");
    setSaveError("");
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medicines: meds.map(toSavedMed) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save.");
      setSaved((list) => [data.item, ...list]);
      setSaveState("saved");
    } catch (err) {
      setSaveError(err.message);
      setSaveState("error");
    }
  }

  async function deleteSaved(id) {
    setSaved((list) => list.filter((s) => s.id !== id));
    try {
      await fetch(`/api/prescriptions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch {
      loadSavedList();
    }
  }

  // Open a saved prescription in the results view (no photo is kept).
  function openSaved(item) {
    setView("home");
    setPreview(null);
    setPhase("done");
    setResult({
      medicines: item.medicines,
      uncertain_spans: [],
      lab_tests: [],
      demo: false,
    });
    setMeds(item.medicines);
    setEditing(false);
    setActiveSec("sec-medicines");
    setOpenCards({ 0: true });
    setTaken({});
    setReviewed({});
    setIxResult(null);
    setIxState("idle");
    setIxError("");
    setBnState("idle");
    setBnResult(null);
    setBnError("");
    setSaveState("idle");
    setPharmOpen(false);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- scan ---------- */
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
        throw new Error("That reading came back garbled. Please try again with a clearer photo.");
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
        setSaveState("idle");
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
    setSaveState("idle");
    setPhase("idle");
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  // Logo / New scan: back to the upload (input) screen
  function goHome() {
    setPharmOpen(false);
    setDrawerOpen(false);
    setView("home");
    if (phase !== "idle") reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
          medicines: meds.map((m) => ({ name: m.name, strength: m.strength })),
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
    setMeds((list) => list.map((m, idx) => (idx === i ? { ...m, ...patch, edited: true } : m)));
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

  /* ---------- navigation ---------- */
  function navigate(id) {
    setDrawerOpen(false);
    if (id === "home") return goHome();
    if (id === "pharmacies") {
      setView("pharmacies");
      return;
    }
    setView(id);
  }

  function openSignIn() {
    setAuthNotice("");
    setDrawerOpen(false);
    setView("signin");
  }

  const navSections =
    phase === "done" && result
      ? [
          { id: "sec-medicines", label: "Medicines", icon: "pill" },
          result.uncertain_spans?.length ? { id: "sec-review", label: "Check", icon: "eye" } : null,
          { id: "sec-schedule", label: "Schedule", icon: "clock" },
          { id: "sec-reminders", label: "Alarms", icon: "bell" },
          { id: "sec-explain", label: "Explain", icon: "book" },
          { id: "sec-safety", label: "Safety", icon: "shield" },
          result.lab_tests?.length ? { id: "sec-labs", label: "Labs", icon: "flask" } : null,
        ].filter(Boolean)
      : [];

  const takenCount = Object.values(taken).filter(Boolean).length;

  // Dose alarms come from the scan being viewed, otherwise from saved data.
  const scanActive = phase === "done" && result && meds.length > 0;
  const alarmMeds = scanActive ? meds : displaySaved.flatMap((p) => p.medicines);
  const alarmDemo = scanActive ? false : isDemo;

  /* ---------- dose state, reminders, nurse alerts ---------- */
  const dosesDirty = useRef(false);
  const latest = useRef({});
  latest.current = { alarmMeds, doses, user, updateDose };

  function updateDose(key, patch) {
    dosesDirty.current = true;
    setDoses((prev) => ({
      ...prev,
      [key]: { taken: false, enabled: true, alerted: false, snoozedUntil: null, ...prev[key], ...patch },
    }));
  }

  // Load today's dose state when signed in
  useEffect(() => {
    if (!user) return;
    fetch(`/api/doses?date=${todayKey()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setDoses(d.state || {}))
      .catch(() => {});
  }, [user]);

  // Save dose changes made by the user
  useEffect(() => {
    if (!user || !dosesDirty.current) return;
    dosesDirty.current = false;
    fetch("/api/doses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: todayKey(), state: doses }),
    }).catch(() => {});
  }, [doses, user]);

  // While the app is open: flag due doses, send browser notifications, and
  // alert nurse relatives once a dose is overdue.
  useEffect(() => {
    const notified = new Set();
    async function tick() {
      const { alarmMeds, doses, user, updateDose } = latest.current;
      if (!alarmMeds || alarmMeds.length === 0) return;
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const due = buildAlarms(alarmMeds).filter((a) => {
        const d = doses[a.key] || {};
        if (d.taken || d.enabled === false) return false;
        if (d.snoozedUntil && new Date(d.snoozedUntil) > now) return false;
        return a.mins <= nowMins;
      });
      const fresh = due.filter((a) => !notified.has(`${todayKey()}|${a.key}`));
      if (fresh.length) {
        fresh.forEach((a) => notified.add(`${todayKey()}|${a.key}`));
        setDueNow(due);
        if ("Notification" in window && Notification.permission === "granted") {
          fresh.forEach((a) => new Notification(`Time for ${a.name}`, { body: a.dose }));
        }
      }
      const overdue = due.filter((a) => !doses[a.key]?.alerted && nowMins - a.mins >= 30);
      if (user && overdue.length) {
        try {
          const d = await fetch("/api/nurse").then((r) => (r.ok ? r.json() : null));
          const patient = (d?.patients || []).find((p) => p.active);
          if (patient) {
            for (const a of overdue) {
              if (nowMins - a.mins < patient.alertAfter) continue;
              const res = await fetch("/api/nurse/alert", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ patientId: patient.id, medicine: a.name }),
              });
              if (res.ok) updateDose(a.key, { alerted: true });
            }
          }
        } catch {}
      }
    }
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  // Sign-in redirects back with ?auth_error=... when a provider step fails
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("auth_error");
    if (!e) return;
    setAuthNotice(AUTH_MESSAGES[e] || "Sign-in did not work. Please try again.");
    setView("signin");
    window.history.replaceState({}, "", "/");
  }, []);

  /* ---------- shared pieces ---------- */
  const headerEl = (
    <>
      <Header
        showNav={view === "home" && phase === "done" && !!result}
        sections={navSections}
        activeSection={activeSec}
        onSelectSection={setActiveSec}
        onHome={goHome}
        homeDisabled={phase === "parsing"}
        onOpenPharmacies={() => setPharmOpen(true)}
        onScanAgain={reset}
        onOpenSidebar={() => setDrawerOpen(true)}
        sidebarOpen={drawerOpen}
      />
      {pharmOpen && <PharmacyPanel medicines={meds} onClose={() => setPharmOpen(false)} />}
      <DueToast
        items={dueNow}
        onTaken={(k) => {
          updateDose(k, { taken: true });
          setDueNow((list) => list.filter((x) => x.key !== k));
        }}
        onDismiss={() => setDueNow([])}
      />
    </>
  );

  const sidebarEl = (
    <Sidebar
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      collapsed={sbCollapsed}
      onToggleCollapse={() => setSbCollapsed((c) => !c)}
      view={view}
      onNavigate={navigate}
      user={user}
      savedCount={displaySaved.length}
      recent={displaySaved}
      onOpenSaved={openSaved}
      onSignIn={openSignIn}
      onLogout={() => setLogoutOpen(true)}
    />
  );

  const logoutEl = (
    <LogoutDialog
      open={logoutOpen}
      user={user}
      busy={loggingOut}
      onCancel={() => setLogoutOpen(false)}
      onConfirm={signOut}
    />
  );

  /* ---------- sign in / sign up: full page, no sidebar ---------- */
  if (view === "signin" || view === "signup") {
    return (
      <AuthPage
        mode={view}
        notice={authNotice}
        onSwitch={(m) => {
          setAuthNotice("");
          setView(m);
        }}
        onSignedIn={onSignedIn}
        onBack={() => setView("home")}
      />
    );
  }

  /* ---------- shell views ---------- */
  let content;
  if (view === "saved") {
    content = (
      <SavedView
        saved={displaySaved}
        isDemo={isDemo}
        onOpen={openSaved}
        onScan={goHome}
        onDelete={deleteSaved}
      />
    );
  } else if (view === "alarms") {
    content = (
      <DoseAlarms
        medicines={alarmMeds}
        isDemo={alarmDemo}
        signedIn={!!user}
        doses={doses}
        onUpdate={updateDose}
        onOpenSaved={() => navigate("saved")}
      />
    );
  } else if (view === "medicines") {
    content = <MedicinesDirectory prescriptions={displaySaved} isDemo={isDemo} />;
  } else if (view === "pharmacies") {
    content = <PharmacyPage />;
  } else if (view === "nurse") {
    content = <NurseAgent user={user} />;
  } else if (view === "settings") {
    content = (
      <SettingsPage user={user} prescriptions={displaySaved} onSaveProfile={saveProfile} />
    );
  } else if (view === "help") {
    content = <HelpPage />;
  } else {
    content = null; // home is rendered below
  }

  if (content) {
    return (
      <div className={`app${sbCollapsed ? " sb-collapsed" : ""}`}>
        {sidebarEl}
        <div className="app-main">
          <div className="wrap wide">
            {headerEl}
            {content}
            <Footer />
          </div>
        </div>
        {logoutEl}
      </div>
    );
  }

  /* ---------- home: upload, summary, results ---------- */
  return (
    <div className={`app${sbCollapsed ? " sb-collapsed" : ""}`}>
      {sidebarEl}
      <div className="app-main">
        <div
          className={`wrap${phase === "done" ? " wide" : ""}${
            phase === "idle" || phase === "parsing" ? " has-bar" : ""
          }`}
        >
          {headerEl}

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
              <input ref={fileRef} type="file" accept="image/*" onChange={onFile} hidden />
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
              <div className="desk-tabs">
                <FeatureNav sections={navSections} active={activeSec} onSelect={setActiveSec} />
              </div>
              <div className="split">
                <aside className="split-left">
                  <div className="rx-panel">
                    <p className="rx-label">Your prescription</p>
                    {preview && preview.startsWith("data:image/heic") ? (
                      <p className="hint" style={{ margin: 0 }}>
                        HEIC photo scanned. A preview is not shown in this browser.
                      </p>
                    ) : preview ? (
                      <img src={preview} alt="Scanned prescription" />
                    ) : (
                      <p className="hint" style={{ margin: 0 }}>
                        Saved prescription. Photos are not kept, only the medicine list.
                      </p>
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
                    <p className="sum-kicker">Reading complete</p>
                    <div className="sum-head">
                      <div>
                        <h2 className="section-title" id="sec-medicines">Prescription summary</h2>
                        <p className="hint" style={{ margin: 0 }}>
                          {meds.length} medicine{meds.length === 1 ? "" : "s"} detected
                        </p>
                      </div>
                      <div className="sum-actions">
                        <button
                          className="btn ghost"
                          onClick={saveCurrent}
                          disabled={saveState === "saving" || editing}
                        >
                          {saveState === "saving"
                            ? "Saving…"
                            : saveState === "saved"
                            ? "Saved ✓"
                            : "Save"}
                        </button>
                        <button className="btn" onClick={() => navigate("alarms")} disabled={editing}>
                          Set all alarms
                        </button>
                      </div>
                    </div>
                    {saveState === "error" && <p className="save-error">{saveError}</p>}

                    {editing ? (
                      <>
                        <p className="hint" style={{ marginTop: 0 }}>
                          Fix any name, strength or dose that is wrong. Leave a slot
                          empty for no dose. Press Done to update the schedule and checks.
                        </p>
                        {meds.map((m, i) => (
                          <MedicineEditor key={i} med={m} index={i} onChange={updateMed} onRemove={removeMed} />
                        ))}
                        <button className="btn ghost" onClick={addMed}>+ Add medicine</button>
                        <button className="btn" onClick={finishEditing}>Done</button>
                      </>
                    ) : (
                      <>
                        <button className="btn ghost edit-btn" onClick={() => setEditing(true)}>
                          Edit medicines
                        </button>
                        <div className="sum-list">
                          {meds.map((m, i) => (
                            <div key={i} className="fade-up" style={{ animationDelay: `${i * 70}ms` }}>
                              <SummaryCard med={m} />
                            </div>
                          ))}
                        </div>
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
                                onClick={() => setReviewed((r) => ({ ...r, [i]: !r[i] }))}
                              >
                                <span className="dose-check">{reviewed[i] ? "✓" : ""}</span>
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
                      {takenCount > 0 && <span className="taken-count">{takenCount} taken</span>}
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
                    {bnState === "error" && <p style={{ color: "var(--red)", fontSize: 14 }}>{bnError}</p>}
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
                        <button className="btn ghost" onClick={checkInteractions}>Try again</button>
                      </>
                    )}
                    {ixState === "done" && ixResult &&
                      (ixResult.interactions.length === 0 ? (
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
                      ))}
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
                        <h2 className="section-title" id="sec-labs">Lab tests · {result.lab_tests.length}</h2>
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
                            <td>{m.name} {m.strength || ""}</td>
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
      </div>
      {logoutEl}
    </div>
  );
}
