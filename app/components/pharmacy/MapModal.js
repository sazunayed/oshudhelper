"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "leaflet/dist/leaflet.css";
import { distanceM, openStatus } from "@/lib/pharmacy";

const fmt = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);
const RED = "#c0392b";
const SELECTED = "#1a73e8";

// Full-screen map. Close (×) sits in the top-right corner of the map.
// The right panel lists every pharmacy: name, phone, location and open/closed.
// Tapping a pin or a list row selects it and draws the road route.
export default function MapModal({ pharmacy, pins, center: start, onClose }) {
  const el = useRef(null);
  const leaf = useRef({ map: null, L: null, me: null, line: null, routedFrom: null, fitted: false, markers: {} });
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState(start ? { lat: start.lat, lng: start.lng } : null);
  const [trip, setTrip] = useState(null);
  const [note, setNote] = useState(start ? "" : "Finding your location…");
  // Nearest pharmacy is chosen first, so the route shows straight away.
  const [selected, setSelected] = useState(pharmacy || (pins && pins[0]) || null);

  const list = pins || (pharmacy ? [pharmacy] : []);
  const pick = (p) => {
    leaf.current.touched = true;
    setSelected(p);
  };

  useEffect(() => {
    // Capture phase, so Escape closes only the map and not the panel under it.
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  useEffect(() => {
    const s = leaf.current;
    let gone = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (gone || !el.current) return;
      s.L = L;
      // Centre on the person; fall back to the pharmacy, then Dhaka.
      const c = start
        ? { lat: start.lat, lon: start.lng }
        : pharmacy || list[0] || { lat: 23.8103, lon: 90.4125 };
      s.map = L.map(el.current, { zoomControl: false }).setView([c.lat, c.lon], 16);
      L.control.zoom({ position: "bottomright" }).addTo(s.map);
      // The panel sizes after first paint; tell Leaflet so tiles fill the whole map.
      s.map.invalidateSize();
      setTimeout(() => s.map && s.map.invalidateSize(), 150);
      if (typeof ResizeObserver !== "undefined") {
        s.ro = new ResizeObserver(() => s.map && s.map.invalidateSize());
        s.ro.observe(el.current);
      }
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(s.map);
      for (const p of list) {
        s.markers[p.id] = L.circleMarker([p.lat, p.lon], {
          radius: 10, color: "#ffffff", weight: 3, fillColor: RED, fillOpacity: 1,
        })
          .bindTooltip(p.name, { direction: "top" })
          .on("click", () => pick(p))
          .addTo(s.map);
      }
      
      // Frame the person and every pharmacy, so the whole area is visible.
      s.map.invalidateSize();
      const pts = list.map((p) => [p.lat, p.lon]);
      pts.push([c.lat, c.lon]);
      if (pts.length > 1) s.map.fitBounds(pts, { padding: [60, 60], maxZoom: 16 });
      setReady(true);
    })();
    return () => {
      gone = true;
      if (s.ro) s.ro.disconnect();
      if (s.map) s.map.remove();
      // Forget everything tied to the removed map so a fresh mount starts clean.
      s.map = null;
      s.me = null;
      s.line = null;
      s.routedFrom = null;
      s.fitted = false;
      s.markers = {};
    };
  }, []);

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setNote("This browser cannot share location.");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setMe({ lat: p.coords.latitude, lng: p.coords.longitude });
        setNote("");
      },
      () => setNote("Allow location to see the route from where you are."),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  // Your live position.
  useEffect(() => {
    const s = leaf.current;
    if (!ready || !s.map || !me) return;
    if (s.me) s.me.setLatLng([me.lat, me.lng]);
    else {
      s.me = s.L.circleMarker([me.lat, me.lng], {
        radius: 9, color: "#ffffff", weight: 3, fillColor: SELECTED, fillOpacity: 1,
      }).addTo(s.map);
    }
  }, [me, ready]);

  // Highlight the chosen pharmacy and reset the old route.
  useEffect(() => {
    const s = leaf.current;
    if (!ready || !s.map) return;
    for (const [id, m] of Object.entries(s.markers)) {
      const on = selected && String(selected.id) === id;
      m.setStyle({ fillColor: on ? SELECTED : RED, radius: on ? 12 : 10 });
      if (on) m.bringToFront();
    }
    if (s.line) {
      s.line.remove();
      s.line = null;
    }
    s.routedFrom = null;
    s.fitted = false;
    setTrip(null);
    // Without your position, pan to a pharmacy only when the user picked it.
    if (selected && !me && s.touched) s.map.panTo([selected.lat, selected.lon]);
  }, [selected, ready]);

  // Road route to the chosen pharmacy.
  useEffect(() => {
    const s = leaf.current;
    if (!ready || !s.map || !me || !selected) return;
    // Ask for a new route only after moving 100 m.
    if (s.routedFrom && distanceM(s.routedFrom, me) < 100) return;
    s.routedFrom = me;
    const to = { lat: selected.lat, lng: selected.lon };
    let stale = false;
    const draw = (points, dashed) => {
      if (stale || !s.map) return;
      if (s.line) s.line.remove();
      s.line = s.L.polyline(points, {
        color: SELECTED, weight: 5, dashArray: dashed ? "8 10" : null,
      }).addTo(s.map);
      if (!s.fitted) {
        // Frame the route together with every pharmacy pin, so none is cut off.
        const b = s.L.latLngBounds(points);
        list.forEach((p) => b.extend([p.lat, p.lon]));
        s.map.fitBounds(b, { padding: [60, 60], maxZoom: 16 });
      }
      s.fitted = true;
    };
    fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: me, to }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (stale) return;
        draw(d.line, false);
        setTrip(`${fmt(d.distance)} by road · about ${Math.max(1, Math.round(d.duration / 60))} min by car`);
      })
      .catch(() => {
        if (stale) return;
        draw([[me.lat, me.lng], [to.lat, to.lng]], true);
        setTrip(`${fmt(Math.round(distanceM(me, to)))} in a straight line · road route not available`);
      });
    return () => {
      stale = true;
    };
  }, [me, ready, selected]);

  function recenter() {
    const s = leaf.current;
    if (!s.map) return;
    const at = me || (start && { lat: start.lat, lng: start.lng });
    if (at) s.map.setView([at.lat, at.lng], Math.max(s.map.getZoom(), 16));
  }

  return createPortal(
    <div className="mm-backdrop" onClick={onClose}>
      <div
        className="mm"
        role="dialog"
        aria-modal="true"
        aria-label="Pharmacies near you"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mm-mapwrap">
          <div ref={el} className="mm-map" />
          <button className="mm-locate" onClick={recenter} aria-label="Centre on my location" title="My location">
            ◎
          </button>
          <button className="mm-close" onClick={onClose} aria-label="Close map" autoFocus>
            ×
          </button>
        </div>
        <aside className="mm-side">
          <div className="mm-side-head">
            <strong>Pharmacies near you · {list.length}</strong>
            <span>{note || (list.length ? "Tap a pharmacy to see the route" : "No pharmacy found within 2 km")}</span>
          </div>
          {list.length === 0 && (
            <p className="mm-empty">
              No pharmacy is listed on the map within 2 km of you. Move the map to look around, or try again from another spot.
            </p>
          )}
          <ul className="mm-list">
            {list.map((ph) => {
              const status = openStatus(ph.hours);
              const on = selected && selected.id === ph.id;
              return (
                <li key={ph.id}>
                  <div
                    className={`mm-item${on ? " on" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => pick(ph)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") pick(ph);
                    }}
                  >
                    <div className="mm-item-top">
                      <strong>{ph.name}</strong>
                      {status && <span className={`mm-badge ${status}`}>{status === "open" ? "Open" : "Closed"}</span>}
                    </div>
                    <span>
                      {ph.address || "Address not listed"}
                      {ph.distance != null ? ` · ${fmt(ph.distance)}` : ""}
                    </span>
                    <span>
                      {ph.phone ? (
                        <a href={`tel:${ph.phone}`} onClick={(e) => e.stopPropagation()}>{ph.phone}</a>
                      ) : (
                        "Phone not listed"
                      )}
                    </span>
                    <span>{ph.hours ? `Hours: ${ph.hours}` : "Hours not listed"}</span>
                    {on && (
                      <>
                        {trip && <span className="mm-trip">{trip}</span>}
                        <div className="mm-actions">
                          {ph.phone && (
                            <a className="btn ghost" href={`tel:${ph.phone}`} onClick={(e) => e.stopPropagation()}>
                              Call
                            </a>
                          )}
                          <a
                            className="btn"
                            href={`https://www.google.com/maps/dir/?api=1&destination=${ph.lat},${ph.lon}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Navigate
                          </a>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>,
    document.body
  );
}
