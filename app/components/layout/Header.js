"use client";

import { createPortal } from "react-dom";
import FeatureNav from "@/components/layout/FeatureNav";
import FeatureMenu from "@/components/layout/FeatureMenu";

// Top bar: logo (home), feature tabs (results only), map icon for pharmacies.
export default function Header({
  showNav,
  sections,
  activeSection,
  onSelectSection,
  onHome,
  homeDisabled,
  onOpenPharmacies,
  onScanAgain,
  onOpenSidebar,
  sidebarOpen,
}) {
  return (
    <header className="top">
      <button
        type="button"
        className="brand brand-home"
        onClick={onHome}
        disabled={homeDisabled}
        aria-label="Oshudh home, scan a prescription"
        title="Home"
      >
        <img className="brand-mark" src="/icon.svg" alt="" aria-hidden="true" />
        Oshudh<small>ওষুধ</small>
      </button>
      <div className="hdr-nav">
        {showNav && (
          <FeatureNav
            sections={sections}
            active={activeSection}
            onSelect={onSelectSection}
          />
        )}
      </div>
      <div className="hdr-end">
        <button
          type="button"
          className="hdr-icon"
          onClick={onOpenSidebar}
          aria-label="Open menu"
          aria-expanded={!!sidebarOpen}
          title="Menu"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <button
          className="hdr-icon"
          onClick={onOpenPharmacies}
          aria-label="Pharmacies on map"
          title="Pharmacies near you"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
        </button>
        {showNav && (
          <FeatureMenu
            sections={sections}
            active={activeSection}
            onSelect={onSelectSection}
          />
        )}
      </div>
    </header>
  );
}
