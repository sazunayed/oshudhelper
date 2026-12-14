"use client";

const fmt = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);

// Name, location and phone for each pharmacy, with Google Maps links.
export default function PharmacyList({ pharmacies }) {
  return (
    <ul className="pf-list">
      {pharmacies.map((ph) => {
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${ph.lat},${ph.lon}`;
        const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${ph.lat},${ph.lon}`;
        return (
          <li className="pf-item pl-item" key={ph.id}>
            <div className="pf-info">
              <strong>{ph.name}</strong>
              <span>
                {ph.address || "Address not listed"}
                {ph.distance != null ? ` · ${fmt(ph.distance)}` : ""}
              </span>
              <span>
                {ph.phone ? <a href={`tel:${ph.phone}`}>{ph.phone}</a> : "Phone not listed"}
                {ph.openNow != null ? ` · ${ph.openNow ? "Open now" : "Closed now"}` : ""}
                {ph.hours ? ` · ${ph.hours}` : ""}
              </span>
            </div>
            <div className="pl-links">
              <a className="am-link" href={mapUrl} target="_blank" rel="noopener noreferrer">
                Google Maps
              </a>
              <a className="am-link" href={navUrl} target="_blank" rel="noopener noreferrer">
                Directions
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
