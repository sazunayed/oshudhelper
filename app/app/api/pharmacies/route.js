import { NextResponse } from "next/server";
import { rateLimit, peekRateLimit } from "@/lib/rate-limit";
import {
  SEARCH_RADIUS_M,
  buildPharmacyQuery,
  buildPhoneQuery,
  parseOverpass,
  phonePattern,
} from "@/lib/pharmacy";

// POST /api/pharmacies
//   { lat, lng }   -> pharmacies within 2 km
//   { phone }      -> pharmacies in Bangladesh listing that number
// Locations and phone numbers are used for this one search and are not stored or logged.
export const maxDuration = 30;

const LIMITS = [
  { limit: 10, windowMs: 60 * 1000 },
  { limit: 60, windowMs: 60 * 60 * 1000 },
];
// Public Overpass servers. Tried in order if one is busy or times out.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const FALLBACK_RADIUS_M = 5000;
// Distances the user can choose (metres). Kept small so the Overpass query stays fast.
const ALLOWED_RANGES = [500, 1000, 2000, 5000];



// Overpass can answer 200 OK with an empty result and a "remark" when a query
// fails or times out. Treat that as an error, not as "no pharmacies".
async function runOverpass(query) {
  let lastErr = null;
  for (const url of OVERPASS_URLS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(25000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
      });
      if (!res.ok) throw new Error(`map data service ${res.status}`);
      const json = await res.json();
      if (json.remark && /error|timed out|runtime/i.test(json.remark)) {
        throw new Error(`overpass remark: ${json.remark}`);
      }
      return json;
    } catch (err) {
      lastErr = err;
      console.error("overpass failed at", url, err && err.message);
    }
  }
  throw lastErr || new Error("no map data service available");
}

function tooMany(retryAfter) {
  return NextResponse.json(
    { error: "Too many searches in a short time. Please wait a little." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export async function POST(req) {
  const peek = await peekRateLimit(req, "pharmacy", LIMITS);
  if (!peek.ok) return tooMany(peek.retryAfter);

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send a search." }, { status: 400 });
  }

  let query;
  let from = null;
  if (typeof body?.phone === "string") {
    const pattern = phonePattern(body.phone);
    if (!pattern) {
      return NextResponse.json(
        { error: "Enter a valid Bangladeshi phone number." },
        { status: 400 }
      );
    }
    query = buildPhoneQuery(pattern);
  } else {
    const lat = Number(body?.lat);
    const lng = Number(body?.lng);
    if (
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180
    ) {
      return NextResponse.json({ error: "Send a valid location." }, { status: 400 });
    }
    from = { lat, lng };
    query = buildPharmacyQuery(lat, lng, SEARCH_RADIUS_M);
  }

  const rl = await rateLimit(req, "pharmacy", LIMITS);
  if (!rl.ok) return tooMany(rl.retryAfter);

  try {
    // The user can pick a range. Without a pick, 2 km and then 5 km are tried.
    const picked = from && ALLOWED_RANGES.includes(Number(body?.radius)) ? Number(body.radius) : null;
    if (picked) {
      const pj = await runOverpass(buildPharmacyQuery(from.lat, from.lng, picked));
      return NextResponse.json({ pharmacies: parseOverpass(pj, from), radius_m: picked });
    }

    let json = await runOverpass(query);
    let pharmacies = parseOverpass(json, from);
    let radius = from ? SEARCH_RADIUS_M : null;

    // Nothing within 2 km: look a little wider before saying none exist.
    if (from && pharmacies.length === 0) {
      json = await runOverpass(buildPharmacyQuery(from.lat, from.lng, FALLBACK_RADIUS_M));
      pharmacies = parseOverpass(json, from);
      radius = FALLBACK_RADIUS_M;
    }
    return NextResponse.json({ pharmacies, radius_m: radius });
  } catch (err) {
    console.error("pharmacies failed:", err && err.message);
    return NextResponse.json(
      { error: "Could not load pharmacies right now. Please try again." },
      { status: 503 }
    );
  }
}
