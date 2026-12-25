import { beginOAuth } from "@/lib/oauth-flow";

export async function GET(req) {
  return beginOAuth(req, "google");
}
