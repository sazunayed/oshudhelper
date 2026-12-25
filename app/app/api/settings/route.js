import { NextResponse } from "next/server";
import { currentUser, failure } from "@/lib/accounts";
import { getDoc, putDoc, cleanSettings } from "@/lib/userdata";

const DEFAULTS = cleanSettings({});
const SIGN_IN = () => NextResponse.json({ error: "Sign in first." }, { status: 401 });

export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    return NextResponse.json({ settings: await getDoc(user.id, "settings", DEFAULTS) });
  } catch (err) {
    return failure(err);
  }
}

export async function PUT(req) {
  try {
    const user = await currentUser(req);
    if (!user) return SIGN_IN();
    const body = await req.json().catch(() => null);
    const settings = cleanSettings(body);
    await putDoc(user.id, "settings", settings);
    return NextResponse.json({ settings });
  } catch (err) {
    return failure(err);
  }
}
