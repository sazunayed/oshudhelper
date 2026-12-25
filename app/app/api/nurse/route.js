import { NextResponse } from "next/server";
import { currentUser, failure } from "@/lib/accounts";
import { getDoc, putDoc, cleanPatients } from "@/lib/userdata";

const SIGN_IN = () => NextResponse.json({ error: "Sign in first." }, { status: 401 });

// GET -> nurse profiles and the alert log
export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    return NextResponse.json({
      patients: await getDoc(user.id, "nurse", []),
      alerts: await getDoc(user.id, "alerts", []),
    });
  } catch (err) {
    return failure(err);
  }
}

// PUT { patients } -> replaces the nurse profiles
export async function PUT(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    const body = await req.json().catch(() => null);
    const clean = cleanPatients(body?.patients);
    if (clean.error) return NextResponse.json({ error: clean.error }, { status: 400 });
    await putDoc(user.id, "nurse", clean.patients);
    return NextResponse.json({ patients: clean.patients });
  } catch (err) {
    return failure(err);
  }
}
