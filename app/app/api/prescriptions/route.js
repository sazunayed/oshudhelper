import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  currentUser,
  listSaved,
  addSaved,
  removeSaved,
  cleanMedicines,
  failure,
} from "@/lib/accounts";

const NOT_SIGNED_IN = () =>
  NextResponse.json({ error: "Sign in to use saved prescriptions." }, { status: 401 });

// GET: the signed-in user's saved prescriptions, newest first.
export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (!user) return NOT_SIGNED_IN();
    return NextResponse.json({ items: await listSaved(user.id) });
  } catch (err) {
    return failure(err);
  }
}

// POST { medicines } -> saves one prescription to the account.
export async function POST(req) {
  const limit = await rateLimit(req, "rx-save", [
    { limit: 60, windowMs: 60 * 60 * 1000 },
  ]);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many saves. Please wait and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }
  try {
    const user = await currentUser(req);
    if (!user) return NOT_SIGNED_IN();
    const body = await req.json().catch(() => null);
    const medicines = cleanMedicines(body?.medicines);
    if (!medicines) {
      return NextResponse.json({ error: "There are no medicines to save." }, { status: 400 });
    }
    const item = await addSaved(user.id, medicines);
    return NextResponse.json({ item });
  } catch (err) {
    return failure(err);
  }
}

// DELETE ?id=... -> removes one of the user's saved prescriptions.
export async function DELETE(req) {
  try {
    const user = await currentUser(req);
    if (!user) return NOT_SIGNED_IN();
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id || id.length > 64) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }
    await removeSaved(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err);
  }
}
