import { NextResponse } from "next/server";
import { currentUser, updateProfile, cleanProfile, failure } from "@/lib/accounts";

// PATCH { name, phone } -> updates the signed-in user's profile.
export async function PATCH(req) {
  try {
    const user = await currentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const profile = cleanProfile(body);
    if (profile.error) {
      return NextResponse.json({ error: profile.error }, { status: 400 });
    }
    const updated = await updateProfile(user.id, profile);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return failure(err);
  }
}
