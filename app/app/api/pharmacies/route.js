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
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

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
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query),
    });
    if (!res.ok) throw new Error(`map data service ${res.status}`);
    const json = await res.json();
    return NextResponse.json({ pharmacies: parseOverpass(json, from) });
  } catch (err) {
    console.error("pharmacies failed:", err && err.message);
    return NextResponse.json(
      { error: "Could not load pharmacies right now. Please try again." },
      { status: 503 }
    );
  }
}
