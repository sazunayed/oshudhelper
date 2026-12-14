"use client";

import { useEffect, useRef, useState } from "react";
import { distanceM } from "@/lib/pharmacy";
import PharmacyList from "@/components/pharmacy/PharmacyList";

// Pharmacies around the user's current location, found on open (OpenStreetMap data).
// The app does NOT check stock. The user calls the pharmacy to confirm.
export default function PharmacyFinder({ medicines }) {
  const [status, setStatus] = useState("locating"); // locating | ready | denied | error | unsupported
  const [pos, setPos] = useState(null); // { lat, lng }
  const [pharmacies, setPharmacies] = useState([]);
  const [radiusM, setRadiusM] = useState(2000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const watchId = useRef(null);
  const lastSearch = useRef(null);

  const names = (medicines || []).map((m) => m.name).filter(Boolean).join(", ");

  function stopWatch() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    stopWatch();
    setError("");
    setStatus("locating");
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setStatus("ready");
      },
      (e) => {
        stopWatch();
        if (e.code === 1) {
          setStatus("denied");
          setError(
            "Location is blocked for this site. Allow location for this site in your browser's site settings, then reload the page."
          );
        } else {
          setStatus("error");
          setError("Could not find your location. Check that location services are on, then try again.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }

  // Find the user on open, so nearby pharmacies show straight away.
  useEffect(() => {
    locate();
    return stopWatch;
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

  function copyMessage() {
    const text = `আপনাদের কাছে এই ওষুধগুলো আছে কি? ${names}`;
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  }

  const googleAreaUrl = pos ? `https://www.google.com/maps/search/pharmacy/@${pos.lat},${pos.lng},15z` : null;
  const radiusText = radiusM >= 1000 ? `${radiusM / 1000} km` : `${radiusM} m`;

  return (
    <section className="pf">
      <p className="pf-lede">
        Pharmacies around you. The app cannot see stock, so call a pharmacy to confirm they have your medicines.
      </p>

      {error && <p className="am-err">{error}</p>}
      {(status === "denied" || status === "error") && (
        <button className="btn" onClick={locate}>
          Try again
        </button>
      )}
      {status === "unsupported" && <p className="am-note">This browser cannot share location.</p>}
      {status === "locating" && !error && <p className="am-note">Finding your location…</p>}

      {loading && <p className="am-note">Searching nearby…</p>}

      {pharmacies.length > 0 && <PharmacyList pharmacies={pharmacies} />}

      {status === "ready" && !loading && !error && pharmacies.length === 0 && (
        <p className="am-note">
          No pharmacy found within {radiusText}. Open Google Maps below to look around.
        </p>
      )}

      {googleAreaUrl && (
        <a className="btn ghost pf-open-map" href={googleAreaUrl} target="_blank" rel="noopener noreferrer">
          Open in Google Maps
        </a>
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
