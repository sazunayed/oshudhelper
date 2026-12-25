import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { currentUser, failure } from "@/lib/accounts";
import { getDoc, putDoc } from "@/lib/userdata";
import { whatsappConfigured, sendNurseAlert } from "@/lib/whatsapp";

// POST { patientId, medicine } -> WhatsApp alert to that patient's relatives
// who have consented. Recipients come from the saved profile, never the request.
export async function POST(req) {
  const limit = await rateLimit(req, "nurse-alert", [
    { limit: 30, windowMs: 60 * 60 * 1000 },
  ]);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many alerts. Try again later." }, { status: 429 });
  }
  try {
    const user = await currentUser(req);
    if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    if (!whatsappConfigured()) {
      return NextResponse.json(
        { error: "WhatsApp alerts are not set up on this server yet." },
        { status: 503 }
      );
    }
    const body = await req.json().catch(() => null);
    const medicine = typeof body?.medicine === "string" ? body.medicine.trim().slice(0, 120) : "";
    const patients = await getDoc(user.id, "nurse", []);
    const patient = patients.find((p) => p.id === body?.patientId && p.active);
    if (!patient || !medicine) {
      return NextResponse.json({ error: "No active patient matches this alert." }, { status: 400 });
    }

    const results = [];
    for (const r of patient.relatives) {
      let sent = false;
      try {
        sent = await sendNurseAlert({ to: r.phone, patientName: patient.name, medicine });
      } catch {}
      results.push({ to: r.name, state: sent ? "Delivered" : "Failed" });
    }

    const log = await getDoc(user.id, "alerts", []);
    const entries = results.map((r) => ({
      at: new Date().toISOString(),
      patient: patient.name,
      medicine,
      to: r.to,
      state: r.state,
    }));
    await putDoc(user.id, "alerts", [...entries, ...log].slice(0, 200));
    return NextResponse.json({ results });
  } catch (err) {
    return failure(err);
  }
}
