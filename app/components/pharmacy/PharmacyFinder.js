"use client";

import { useEffect, useRef, useState } from "react";
import { AREAS, distanceM } from "@/lib/pharmacy";
import PharmacyList from "@/components/pharmacy/PharmacyList";

const RANGES = [
  { m: 500, label: "500 m" },
  { m: 1000, label: "1 km" },
  { m: 2000, label: "2 km" },
  { m: 5000, label: "5 km" },
];

// Live location + nearby pharmacies (OpenStreetMap data). The map opens in Google Maps.
// The app does NOT check stock. The user calls the pharmacy to confirm.
export default function PharmacyFinder({ medicines, autoStart }) {
  const [status, setStatus] = useState("idle"); // idle | locating | ready | denied | error | unsupported
  const [pos, setPos] = useState(null); // { lat, lng, acc }
  const [pharmacies, setPharmacies] = useState([]);
  const [radiusM, setRadiusM] = useState(2000);
  const [rangeM, setRangeM] = useState(2000); // distance the user picked
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [areaName, setAreaName] = useState(""); // set when a Dhaka area is used instead of live location
  const watchId = useRef(null);
  const lastSearch = useRef(null);

  const names = (medicines || []).map((m) => m.name).filter(Boolean).join(", ");

  function stopWatch() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  }

  // Use a chosen Dhaka area when live location is blocked or wrong.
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
          setError("Your browser could not find your position. Make sure location services are on, then try again.");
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

  // Clean up the watch when this panel unmounts.
  useEffect(() => stopWatch, []);

  // Search on the first fix, then again after moving more than 400 m.
  useEffect(() => {
    if (!pos) return;
    const last = lastSearch.current;
    if (last && distanceM(last, pos) < 400) return;
    lastSearch.current = pos;
    search(pos, rangeM);
  }, [pos]);

  // A new distance range searches again straight away.
  function changeRange(m) {
    setRangeM(m);
    if (pos) search(pos, m);
  }

  async function search(p, range) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pharmacies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: p.lat, lng: p.lng, radius: range }),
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

  function copyMessage() {
    const text = `আপনাদের কাছে এই ওষুধগুলো আছে কি? ${names}`;
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  }

  // Google Maps search for pharmacies around the current point (opens in a new tab).
  const googleAreaUrl = pos
    ? `https://www.google.com/maps/search/pharmacy/@${pos.lat},${pos.lng},15z`
    : null;

  return (
    <section className="pf">
      <div className="pf-head">
        <p className="pf-lede">
          Pharmacies near you. The app cannot see stock, so call a pharmacy to confirm they have your medicines.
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
      {status === "unsupported" && <p className="am-note">This browser cannot share location.</p>}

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

      {areaName && status === "ready" && (
        <p className="am-note">Showing pharmacies around {areaName}, not your live location.</p>
      )}
      {status === "ready" && !areaName && pos && pos.acc > 300 && (
        <p className="am-note">
          Your location is approximate (about {Math.round(pos.acc)} m). If the pharmacies look far from you, pick your area above.
        </p>
      )}

      {status === "ready" && (
        <div className="pf-area">
          <span className="am-note">Distance</span>
          <div className="pf-range" role="group" aria-label="Distance range">
            {RANGES.map((r) => (
              <button
                key={r.m}
                type="button"
                className={`pf-range-btn${rangeM === r.m ? " on" : ""}`}
                onClick={() => changeRange(r.m)}
                aria-pressed={rangeM === r.m}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && <p className="am-note">Searching nearby…</p>}

      {pharmacies.length > 0 && <PharmacyList pharmacies={pharmacies} />}

      {googleAreaUrl && (
        <a className="btn ghost pf-open-map" href={googleAreaUrl} target="_blank" rel="noopener noreferrer">
          Open in Google Maps
        </a>
      )}

      {status === "ready" && !loading && !error && pharmacies.length === 0 && (
        <p className="am-note">
          No pharmacy found within {radiusM >= 1000 ? `${radiusM / 1000} km` : `${radiusM} m`}. Try Open in Google Maps to look around, or pick another area.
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
