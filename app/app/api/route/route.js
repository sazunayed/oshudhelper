import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

// POST /api/route { from: {lat,lng}, to: {lat,lng} } -> road route for the map.
// Uses the public OSRM demo server, which is meant for light use only.
export const maxDuration = 20;

const LIMITS = [
  { limit: 20, windowMs: 60 * 1000 },
  { limit: 200, windowMs: 60 * 60 * 1000 },
];

const ok = (p) =>
  Number.isFinite(p?.lat) && Number.isFinite(p?.lng) &&
  Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const { from, to } = body || {};
  if (!ok(from) || !ok(to)) {
    return NextResponse.json({ error: "Send a valid location." }, { status: 400 });
  }
  const rl = await rateLimit(req, "route", LIMITS);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`,
      { signal: AbortSignal.timeout(12000) }
    );
    const r = (await res.json()).routes?.[0];
    if (!r) throw new Error(`no route (${res.status})`);
    return NextResponse.json({
      line: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distance: Math.round(r.distance),
      duration: Math.round(r.duration),
    });
  } catch (err) {
    console.error("route failed:", err && err.message);
    return NextResponse.json({ error: "Route not available." }, { status: 503 });
  }
}
