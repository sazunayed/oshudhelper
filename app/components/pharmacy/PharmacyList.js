"use client";

import { useState } from "react";
import MapModal from "@/components/pharmacy/MapModal";

const fmt = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);

// Name, location and phone for each pharmacy, with "View on map" in the corner.
export default function PharmacyList({ pharmacies }) {
  const [shown, setShown] = useState(null);
  return (
    <>
      <ul className="pf-list">
        {pharmacies.map((ph) => (
          <li className="pf-item pl-item" key={ph.id}>
            <div className="pf-info">
              <strong>{ph.name}</strong>
              <span>
                {ph.address || "Address not listed"}
                {ph.distance != null ? ` · ${fmt(ph.distance)}` : ""}
              </span>
              <span>
                {ph.phone ? <a href={`tel:${ph.phone}`}>{ph.phone}</a> : "Phone not listed"}
                {ph.hours ? ` · ${ph.hours}` : ""}
              </span>
            </div>
            <button className="am-link pl-map" onClick={() => setShown(ph)}>
              View on map
            </button>
          </li>
        ))}
      </ul>
      {shown && <MapModal key={shown.id} pharmacy={shown} pins={pharmacies} onClose={() => setShown(null)} />}
    </>
  );
}
