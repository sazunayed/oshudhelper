import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  parseCredentials,
  checkLogin,
  attachSession,
  publicUser,
  failure,
} from "@/lib/accounts";

// POST { email, password } -> signs the user in.
export async function POST(req) {
  const limit = await rateLimit(req, "auth", [
    { limit: 10, windowMs: 60 * 60 * 1000 },
  ]);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }
  const body = await req.json().catch(() => null);
  const creds = parseCredentials(body, { newAccount: false });
  if (creds.error) return NextResponse.json({ error: creds.error }, { status: 400 });
  try {
    const rec = await checkLogin(creds.email, creds.password);
    if (!rec) {
      return NextResponse.json(
        { error: "Email or password is not right." },
        { status: 401 }
      );
    }
    return attachSession(NextResponse.json({ user: publicUser(rec) }), rec);
  } catch (err) {
    return failure(err);
  }
}
