import { NextResponse } from "next/server";
import { currentUser } from "@/lib/accounts";

// GET -> { user } or { user: null } when signed out.
export async function GET(req) {
  try {
    return NextResponse.json({ user: await currentUser(req) });
  } catch {
    return NextResponse.json({ user: null });
  }
}
