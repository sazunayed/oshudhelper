"use client";

import { useState } from "react";

const ICONS = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  bell: (
    <>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  pill: (
    <>
      <rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)" />
      <path d="M8.5 8.5l7 7" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  nurse: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 21c0-4 3-6 7-6s7 2 7 6" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.8-2.4 2-2.4 3.8M12 17h.01" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  collapse: <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />,
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" />,
};

function Ico({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;
}

const NAV = [
  { id: "home", label: "Home", icon: "home" },
  { id: "saved", label: "Saved prescriptions", icon: "bookmark" },
  { id: "alarms", label: "Dose alarms", icon: "bell" },
  { id: "medicines", label: "Medicines", icon: "pill" },
  { id: "pharmacies", label: "Nearby pharmacies", icon: "pin" },
  { id: "nurse", label: "Nurse Agent", icon: "nurse" },
];

const FOOT = [
  { id: "settings", label: "Settings", icon: "gear" },
  { id: "help", label: "Help & Privacy", icon: "help" },
];

// Left sidebar: always visible on desktop, slides over the page on phones.
export default function Sidebar({
  open,
  onClose,
  collapsed,
  onToggleCollapse,
  view,
  onNavigate,
  user,
  savedCount,
  recent,
  onOpenSaved,
  onSignIn,
  onLogout,
}) {
  const [menu, setMenu] = useState(false);
  const who = user ? user.name || user.email.split("@")[0] : "";

  const item = (it) => (
    <button
      key={it.id}
      type="button"
      className={`sb-item${view === it.id ? " on" : ""}`}
      onClick={() => onNavigate(it.id)}
      title={it.label}
      aria-current={view === it.id ? "page" : undefined}
    >
      <Ico name={it.icon} />
      <span className="sb-lbl">{it.label}</span>
      {it.id === "saved" && savedCount > 0 && (
        <span className="sb-count">{savedCount}</span>
      )}
    </button>
  );

  return (
    <>
      <div
        className={`sb-backdrop${open ? " on" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sb${open ? " open" : ""}`} aria-label="Main navigation">
        <div className="sb-top">
          <button type="button" className="sb-brand" onClick={() => onNavigate("home")}>
            <img src="/icon.svg" alt="" aria-hidden="true" />
            <span className="sb-lbl">
              Oshudh<small>ওষুধ</small>
            </span>
          </button>
          <button
            type="button"
            className="sb-collapse"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Ico name="collapse" />
          </button>
        </div>

        <button
          type="button"
          className="sb-new"
          onClick={() => onNavigate("home")}
          title="New scan"
        >
          <Ico name="plus" />
          <span className="sb-lbl">New scan</span>
        </button>

        <nav className="sb-nav" aria-label="Sections">
          {NAV.map(item)}
        </nav>

        {recent.length > 0 && (
          <div className="sb-recent">
            <p className="sb-sec">Recent</p>
            {recent.slice(0, 3).map((r) => {
              const label = r.doctor || r.medicines.map((m) => m.name).join(", ");
              return (
                <button
                  key={r.id}
                  type="button"
                  className="sb-recent-item"
                  onClick={() => onOpenSaved(r)}
                  title={label}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <div className="sb-foot">
          {FOOT.map(item)}

          {user ? (
            <div className="sb-user">
              <span className="sb-avatar" aria-hidden="true">
                {who.charAt(0).toUpperCase()}
              </span>
              <div className="sb-who sb-lbl">
                <strong>{who}</strong>
                <small>{user.email}</small>
              </div>
              <button
                type="button"
                className="sb-dots"
                onClick={() => setMenu((m) => !m)}
                aria-label="Account menu"
                aria-expanded={menu}
              >
                ···
              </button>
              {menu && (
                <div className="sb-menu">
                  <div className="sb-menu-row">
                    <strong>{who}</strong>
                  </div>
                  <div className="sb-menu-row sb-menu-mail">{user.email}</div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      onLogout();
                    }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" />
                    </svg>
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button type="button" className="sb-signin" onClick={onSignIn}>
              <span className="sb-lbl">Sign in to save</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
