// Nearby pharmacy lookup. Uses OpenStreetMap data (no API key).
// Client-safe: no server-only APIs in this file.

export const SEARCH_RADIUS_M = 2000;

// Dhaka areas used when live location is blocked or unavailable.
export const AREAS = [
  { name: "Gulshan 1", lat: 23.7808, lng: 90.4167 },
  { name: "Banani", lat: 23.7936, lng: 90.4043 },
  { name: "Mohakhali", lat: 23.7784, lng: 90.404 },
  { name: "Dhanmondi", lat: 23.7461, lng: 90.3742 },
  { name: "Farmgate", lat: 23.7575, lng: 90.3897 },
  { name: "Motijheel", lat: 23.733, lng: 90.4172 },
  { name: "Mirpur 10", lat: 23.8069, lng: 90.3687 },
  { name: "Uttara", lat: 23.8759, lng: 90.3795 },
  { name: "Bashundhara", lat: 23.8176, lng: 90.4269 },
  { name: "Rampura", lat: 23.76, lng: 90.4268 },
  { name: "Badda", lat: 23.7806, lng: 90.4259 },
  { name: "Khilgaon", lat: 23.7465, lng: 90.4372 },
  { name: "Tejgaon", lat: 23.7644, lng: 90.3936 },
  { name: "Mohammadpur", lat: 23.7589, lng: 90.3587 },
  { name: "Shyamoli", lat: 23.7753, lng: 90.3656 },
  { name: "Kafrul", lat: 23.7889, lng: 90.3808 },
  { name: "Pallabi", lat: 23.8288, lng: 90.3627 },
  { name: "Jatrabari", lat: 23.71, lng: 90.4345 },
  { name: "Old Dhaka (Sadarghat)", lat: 23.7104, lng: 90.4074 },
];
// Bangladesh, as south,west,north,east for Overpass.
export const BD_BBOX = "20.5,88.0,26.7,92.7";

// Great-circle distance in metres between {lat, lng} points.
export function distanceM(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Overpass QL: every pharmacy / chemist node or way within `radius` metres.
// Local shops are often tagged shop=chemist or healthcare=pharmacy, not only amenity=pharmacy.
export function buildPharmacyQuery(lat, lng, radius) {
  const r = Math.min(Math.max(Math.round(radius), 300), 5000);
  const tags = ['"amenity"="pharmacy"', '"shop"="chemist"', '"healthcare"="pharmacy"'];
  const parts = tags
    .flatMap((t) => [`node[${t}](around:${r},${lat},${lng});`, `way[${t}](around:${r},${lat},${lng});`])
    .join("");
  return `[out:json][timeout:15];(${parts});out center 40;`;
}

// Digits-only pattern that matches the number with any separators in between
// (so "01711-123456", "+880 1711 123456" and "1711123456" all match).
// Returns null if the input does not look like a Bangladeshi number.
export function phonePattern(input) {
  let core = String(input || "").replace(/\D/g, "");
  if (core.startsWith("880")) core = core.slice(3);
  if (core.startsWith("0")) core = core.slice(1);
  if (core.length < 7 || core.length > 11) return null;
  return core.split("").join("[^0-9]*");
}

export function buildPhoneQuery(pattern) {
  return (
    `[out:json][timeout:15];` +
    `(node["amenity"="pharmacy"]["phone"~"${pattern}"](${BD_BBOX});` +
    `way["amenity"="pharmacy"]["phone"~"${pattern}"](${BD_BBOX}););` +
    `out center 30;`
  );
}

// Turns Overpass output into a short list. `from` is optional; without it the
// distance is null. Only public tags are kept.
export function parseOverpass(json, from) {
  const out = [];
  for (const el of json?.elements || []) {
    const lat = el.type === "node" ? el.lat : el.center?.lat;
    const lon = el.type === "node" ? el.lon : el.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const t = el.tags || {};
    out.push({
      id: `${el.type}-${el.id}`,
      name: String(t.name || t["name:en"] || "Pharmacy").slice(0, 80),
      lat,
      lon,
      address: String(
        t["addr:full"] ||
          [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"]]
            .filter(Boolean)
            .join(", ")
      ).slice(0, 120),
      phone: String(t.phone || t["contact:phone"] || "").slice(0, 40),
      hours: String(t.opening_hours || "").slice(0, 80),
      distance: from ? Math.round(distanceM(from, { lat, lng: lon })) : null,
    });
  }
  out.sort((a, b) =>
    a.distance == null || b.distance == null ? 0 : a.distance - b.distance
  );
  return out.slice(0, 50);
}

// Best-effort reading of OpenStreetMap opening_hours ("Mo-Su 08:00-22:00; Fr off", "24/7").
// Returns "open", "closed", or null when the text is missing or too unusual to read.
export function openStatus(hours, now = new Date()) {
  const text = String(hours || "").trim();
  if (!text) return null;
  if (/^24\/7$/i.test(text)) return "open";
  const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const dayIdx = (d) => DAYS.indexOf(d);
  const inDays = (spec) => {
    if (!spec) return true;
    return spec.split(",").some((part) => {
      const [a, b] = part.split("-");
      const s = dayIdx(a);
      if (s < 0) return false;
      if (!b) return s === day;
      const e = dayIdx(b);
      if (e < 0) return false;
      // Week runs Mo..Su; walk from s to e with wrap-around.
      for (let d = s, n = 0; n < 7; d = (d + 1) % 7, n++) {
        if (d === day) return true;
        if (d === e) break;
      }
      return false;
    });
  };
  let result = null;
  for (const raw of text.split(";")) {
    const rule = raw.trim();
    if (!rule) continue;
    const m = rule.match(/^((?:[A-Z][a-z](?:-[A-Z][a-z])?)(?:,[A-Z][a-z](?:-[A-Z][a-z])?)*)?\s*(.*)$/);
    if (!m) return null;
    const [, days, rest] = m;
    if (!inDays(days)) continue;
    if (/^(off|closed)$/i.test(rest)) {
      result = "closed";
      continue;
    }
    if (/^24\/7$/i.test(rest)) {
      result = "open";
      continue;
    }
    const ranges = rest.split(",").map((r) => r.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/));
    if (ranges.some((r) => !r)) return null;
    const isOpen = ranges.some((r) => {
      const s = +r[1] * 60 + +r[2];
      const e = +r[3] * 60 + +r[4];
      return s <= e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
    });
    result = isOpen ? "open" : "closed";
  }
  return result;
}
