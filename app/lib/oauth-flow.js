import { NextResponse } from "next/server";
import {
  googleConfigured,
  appleConfigured,
  randomToken,
  pkceChallenge,
  googleAuthUrl,
  googleExchange,
  appleAuthUrl,
  appleExchange,
} from "@/lib/oauth";
import { signPayload, readPayload } from "@/lib/auth";
import { signInWithProvider, attachSession } from "@/lib/accounts";

const OAUTH_COOKIE = "oshudh_oauth";
const isProd = () => process.env.NODE_ENV === "production";

// Apple posts back cross-site, so its state cookie must be SameSite=None.
function cookieOpts(maxAge) {
  return {
    httpOnly: true,
    sameSite: isProd() ? "none" : "lax",
    secure: isProd(),
    path: "/",
    maxAge,
  };
}

export function appBase(req) {
  return (process.env.APP_URL || req.nextUrl.origin).replace(/\/+$/, "");
}

// Step 1: send the browser to the provider's sign-in page.
export function beginOAuth(req, provider) {
  const configured = provider === "google" ? googleConfigured() : appleConfigured();
  if (!configured) {
    return NextResponse.redirect(`${appBase(req)}/?auth_error=${provider}_not_configured`, 303);
  }
  const redirectUri = `${appBase(req)}/api/auth/oauth/${provider}/callback`;
  const state = randomToken();
  const verifier = randomToken();
  const url =
    provider === "google"
      ? googleAuthUrl({ redirectUri, state, challenge: pkceChallenge(verifier) })
      : appleAuthUrl({ redirectUri, state });
  const res = NextResponse.redirect(url, 302);
  res.cookies.set(OAUTH_COOKIE, signPayload({ provider, state, verifier }, 10 * 60 * 1000), cookieOpts(600));
  return res;
}

// Step 2: the provider sends the browser back with a code. Exchange it,
// verify the identity, sign the user in, and send them to the app.
export async function finishOAuth(req, provider, { code, state, nameHint, errorParam }) {
  const base = appBase(req);
  const fail = (reason) => {
    const res = NextResponse.redirect(`${base}/?auth_error=${reason}`, 303);
    res.cookies.set(OAUTH_COOKIE, "", cookieOpts(0));
    return res;
  };
  if (errorParam) return fail(`${provider}_cancelled`);

  const sess = readPayload(req.cookies.get(OAUTH_COOKIE)?.value);
  if (!sess || sess.provider !== provider || !code || !state || sess.state !== state) {
    return fail(`${provider}_failed`);
  }
  try {
    const redirectUri = `${base}/api/auth/oauth/${provider}/callback`;
    const profile =
      provider === "google"
        ? await googleExchange({ code, verifier: sess.verifier, redirectUri })
        : await appleExchange({ code, redirectUri, nameHint });
    if (!profile.email || !profile.emailVerified) return fail(`${provider}_unverified`);

    const user = await signInWithProvider(provider, profile);
    const res = NextResponse.redirect(`${base}/`, 303);
    attachSession(res, user);
    res.cookies.set(OAUTH_COOKIE, "", cookieOpts(0));
    return res;
  } catch (err) {
    if (err.message === "email_in_use") return fail(`${provider}_email_in_use`);
    console.error(`oauth ${provider}:`, err.message);
    return fail(`${provider}_failed`);
  }
}
