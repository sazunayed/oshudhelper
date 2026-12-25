import { NextResponse } from "next/server";
import { currentUser, failure } from "@/lib/accounts";
import { getDoc, putDoc, cleanDoses, pruneDoses, isValidDate } from "@/lib/userdata";

const SIGN_IN = () => NextResponse.json({ error: "Sign in first." }, { status: 401 });

function daysAgo(n) {
  const d = new Date(Date.now() - n * 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

// GET ?date=YYYY-MM-DD -> dose state for that day
export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    const date = new URL(req.url).searchParams.get("date") || "";
    if (!isValidDate(date)) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
    const doc = await getDoc(user.id, "doses", {});
    return NextResponse.json({ state: doc[date]?.state || {} });
  } catch (err) {
    return failure(err);
  }
}

// PUT { date, state } -> replaces the state for that day
export async function PUT(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    const body = await req.json().catch(() => null);
    const clean = cleanDoses(body);
    if (clean.error) return NextResponse.json({ error: clean.error }, { status: 400 });
    const doc = await getDoc(user.id, "doses", {});
    doc[clean.date] = { state: clean.state };
    await putDoc(user.id, "doses", pruneDoses(doc, daysAgo(30)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err);
  }
}
