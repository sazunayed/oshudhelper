import { finishOAuth } from "@/lib/oauth-flow";

// Apple sends the result as a form POST. The name arrives only on the first sign-in.
export async function POST(req) {
  const form = await req.formData();
  let nameHint = "";
  try {
    const u = JSON.parse(String(form.get("user") || "{}"));
    nameHint = [u?.name?.firstName, u?.name?.lastName].filter(Boolean).join(" ");
  } catch {}
  return finishOAuth(req, "apple", {
    code: form.get("code"),
    state: form.get("state"),
    nameHint,
    errorParam: form.get("error"),
  });
}
