import { finishOAuth } from "@/lib/oauth-flow";

export async function GET(req) {
  const p = req.nextUrl.searchParams;
  return finishOAuth(req, "google", {
    code: p.get("code"),
    state: p.get("state"),
    errorParam: p.get("error"),
  });
}
