"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { AREAS, distanceM } from "@/lib/pharmacy";
import MapModal from "@/components/pharmacy/MapModal";
import PharmacyList from "@/components/pharmacy/PharmacyList";

// Live location + nearby pharmacies on an OpenStreetMap map.
// The app does NOT check stock. The user calls the pharmacy to confirm.
export default function PharmacyFinder({ medicines, autoStart }) {
  const [status, setStatus] = useState("idle"); // idle | locating | ready | denied | error | unsupported
  const [pos, setPos] = useState(null); // { lat, lng, acc }
  const [pharmacies, setPharmacies] = useState([]);
  const [radiusM, setRadiusM] = useState(2000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [areaName, setAreaName] = useState(""); // set when a Dhaka area is used instead of live location
  const [mapReady, setMapReady] = useState(false);
  const [big, setBig] = useState(false); // full-screen map open
  const mapEl = useRef(null);
  const leaf = useRef({ map: null, L: null, me: null, markers: [] });
  const watchId = useRef(null);
  const lastSearch = useRef(null);

  const names = (medicines || []).map((m) => m.name).filter(Boolean).join(", ");

  function stopWatch() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  }

  // Use a chosen Dhaka area when live location is blocked.
  function pickArea(name) {
    const a = AREAS.find((x) => x.name === name);
    if (!a) return;
    stopWatch();
    setError("");
    setAreaName(a.name);
    lastSearch.current = null;
    setPos({ lat: a.lat, lng: a.lng, acc: null });
    setStatus("ready");
  }

  function start() {
    setAreaName("");
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setError("");
    setStatus("locating");
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy });
        setStatus("ready");
      },
      (e) => {
        stopWatch();
        // 1 = permission denied, 2 = position unavailable, 3 = timed out.
        if (e.code === 1) {
          setStatus("denied");
          setError(
            "Location is blocked for this site. Allow location for this site in your browser's site settings, then press Use my location again."
          );
        } else if (e.code === 2) {
          setStatus("error");
          setError(
            "Your browser could not find your position. In Brave, allow location for this site and make sure location services are on, then try again."
          );
        } else {
          setStatus("error");
          setError("Finding your location took too long. Move closer to a window or check your connection, then try again.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }

  function stop() {
    stopWatch();
    setAreaName("");
    setStatus("idle");
    setPos(null);
    setPharmacies([]);
    lastSearch.current = null;
  }

  // A medicine search starts the location lookup by itself.
  useEffect(() => {
    if (autoStart && watchId.current === null) start();
  }, [autoStart]);

  // Clean up the watch and the map when this panel unmounts.
  useEffect(() => {
    const state = leaf.current;
    return () => {
      stopWatch();
      if (state.map) state.map.remove();
      state.map = null;
    };
  }, []);

  // Search on the first fix, then again after moving more than 400 m.
  useEffect(() => {
    if (!pos) return;
    const last = lastSearch.current;
    if (last && distanceM(last, pos) < 400) return;
    lastSearch.current = pos;
    search(pos);
  }, [pos]);

  async function search(p) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pharmacies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: p.lat, lng: p.lng }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load pharmacies.");
      setPharmacies(data.pharmacies || []);
      setRadiusM(data.radius_m || 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Map and live "you are here" dot.
  useEffect(() => {
    if (!pos || !mapEl.current) return;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled) return;
      const s = leaf.current;
      if (!s.map) {
        s.L = L;
        s.map = L.map(mapEl.current).setView([pos.lat, pos.lng], 15);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(s.map);
        s.map.invalidateSize();
        if (typeof ResizeObserver !== "undefined") {
          new ResizeObserver(() => s.map && s.map.invalidateSize()).observe(mapEl.current);
        }
        setMapReady(true);
      }
      if (s.me) {
        s.me.setLatLng([pos.lat, pos.lng]);
      } else {
        s.me = L.circleMarker([pos.lat, pos.lng], {
          radius: 8,
          color: "#ffffff",
          weight: 3,
          fillColor: "#1e5b3f",
          fillOpacity: 1,
        }).addTo(s.map);
      }
      s.map.panTo([pos.lat, pos.lng]);
    })();
    return () => {
      cancelled = true;
    };
  }, [pos]);

  // Pharmacy pins.
  useEffect(() => {
    const s = leaf.current;
    if (!mapReady || !s.map || !s.L) return;
    s.markers.forEach((m) => m.remove());
    s.markers = pharmacies.map((ph) =>
      s.L.circleMarker([ph.lat, ph.lon], {
        radius: 6,
        color: "#a8843a",
        weight: 2,
        fillColor: "#f5f0e2",
        fillOpacity: 1,
      })
        .bindTooltip(ph.name)
        .addTo(s.map)
    );
  }, [pharmacies, mapReady]);

  function copyMessage() {
    const text = `আপনাদের কাছে এই ওষুধগুলো আছে কি? ${names}`;
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  }

  const fmt = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);

  return (
    <section className="pf">
      <div className="pf-head">
        <p className="pf-lede">
          Pharmacies near you, with live location. The app cannot see stock, so
          call a pharmacy to confirm they have your medicines.
        </p>
        {status === "ready" ? (
          <button className="am-link" onClick={stop}>
            Stop location
          </button>
        ) : (
          <button className="btn" onClick={start} disabled={status === "locating"}>
            {status === "locating" ? "Finding you…" : "Use my location"}
          </button>
        )}
      </div>

      {error && <p className="am-err">{error}</p>}
      {status !== "locating" && (
        <div className="pf-area">
          <label className="am-note" htmlFor="pf-area">
            {status === "ready" ? "Not your area? Pick it here" : "Or pick an area in Dhaka"}
          </label>
          <select
            id="pf-area"
            className="pf-select"
            value=""
            onChange={(e) => e.target.value && pickArea(e.target.value)}
          >
            <option value="" disabled>Choose area</option>
            {AREAS.map((a) => (
              <option key={a.name} value={a.name}>{a.name}</option>
            ))}
          </select>
        </div>
      )}
      {status === "ready" && !areaName && pos && pos.acc > 300 && (
        <p className="am-note">
          Your location is approximate (about {Math.round(pos.acc)} m). If the pharmacies look far from you, pick your area below.
        </p>
      )}
      {areaName && status === "ready" && (
        <p className="am-note">Showing pharmacies around {areaName}, not your live location.</p>
      )}
      {status === "unsupported" && (
        <p className="am-note">This browser cannot share location.</p>
      )}

      <div ref={mapEl} className="pm-map" hidden={status !== "ready"} />

      {status === "ready" && pos && (
        <button className="btn ghost pf-open-map" onClick={() => setBig(true)}>
          Open map
        </button>
      )}

      {big && pos && (
        <MapModal pins={pharmacies} center={pos} onClose={() => setBig(false)} />
      )}

      {loading && <p className="am-note">Searching within 2 km…</p>}

      {pharmacies.length > 0 && (
        <PharmacyList pharmacies={pharmacies} />
      )}

      {status === "ready" && !loading && !error && pharmacies.length === 0 && (
        <p className="am-note">
          No pharmacy found within {radiusM >= 1000 ? `${radiusM / 1000} km` : `${radiusM} m`}. Try Open map to look around, or pick another area.
        </p>
      )}

      {names && (
        <div className="pf-ask">
          <p className="am-group">When you call, ask</p>
          <p className="pf-msg">{`আপনাদের কাছে এই ওষুধগুলো আছে কি? ${names}`}</p>
          <button className="am-link" onClick={copyMessage}>
            {copied ? "Copied" : "Copy message"}
          </button>
        </div>
      )}
    </section>
  );
}
