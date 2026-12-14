"use client";

import { createPortal } from "react-dom";
import FeatureNav from "@/components/layout/FeatureNav";
import FeatureMenu from "@/components/layout/FeatureMenu";

// Top bar: logo (home), feature tabs (results only), search and "scan again".
export default function Header({
  showNav,
  sections,
  activeSection,
  onSelectSection,
  onHome,
  homeDisabled,
  onToggleSearch,
  onScanAgain,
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
          className="hdr-icon"
          onClick={onToggleSearch}
          aria-label="Search"
          title="Search medicine, pharmacy or phone number"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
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
