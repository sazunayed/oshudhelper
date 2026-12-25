import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  parseCredentials,
  createAccount,
  attachSession,
  publicUser,
  cleanProfile,
  failure,
} from "@/lib/accounts";

// POST { email, password } -> creates an account and signs the user in.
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
  const creds = parseCredentials(body, { newAccount: true });
  if (creds.error) return NextResponse.json({ error: creds.error }, { status: 400 });
  const profile = cleanProfile(body);
  if (profile.error) return NextResponse.json({ error: profile.error }, { status: 400 });
  try {
    const out = await createAccount(creds.email, creds.password, profile);
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status });
    return attachSession(
      NextResponse.json({ user: publicUser(out.user) }),
      out.user
    );
  } catch (err) {
    return failure(err);
  }
}
