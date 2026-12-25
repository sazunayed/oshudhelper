// Google and Apple sign-in helpers. Pure Node (no path aliases) so they can
// be tested directly. Credentials come from environment variables; nothing
// is hard-coded. See SETUP.md for how to obtain them.
import { createHash, randomBytes, sign as cryptoSign, verify as cryptoVerify, createPublicKey } from "crypto";

const env = (name) => process.env[name] || "";

export function googleConfigured() {
  return !!(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET"));
}

export function appleConfigured() {
  return !!(env("APPLE_CLIENT_ID") && env("APPLE_TEAM_ID") && env("APPLE_KEY_ID") && env("APPLE_PRIVATE_KEY"));
}

export function randomToken() {
  return randomBytes(32).toString("base64url");
}

export function pkceChallenge(verifier) {
  return createHash("sha256").update(verifier).digest("base64url");
}

// ---------- ID token verification (RS256 via the provider's JWKS) ----------

const jwksCache = new Map();

async function fetchKeys(url) {
  const hit = jwksCache.get(url);
  if (hit && Date.now() - hit.at < 60 * 60 * 1000) return hit.keys;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Could not load the provider's signing keys.");
  const data = await res.json();
  jwksCache.set(url, { at: Date.now(), keys: data.keys || [] });
  return data.keys || [];
}

// Checks signature, issuer, audience and expiry. Returns the claims.
// `keys` can be passed directly (used by tests).
export async function verifyIdToken(idToken, { jwksUrl, issuers, audience, keys }) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) throw new Error("Malformed ID token.");
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  if (header.alg !== "RS256") throw new Error("Unexpected token algorithm.");
  const set = keys || (await fetchKeys(jwksUrl));
  const jwk = set.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Unknown signing key.");
  const pub = createPublicKey({ key: jwk, format: "jwk" });
  const ok = cryptoVerify("sha256", Buffer.from(`${h}.${p}`), pub, Buffer.from(s, "base64url"));
  if (!ok) throw new Error("Bad token signature.");
  if (!issuers.includes(claims.iss)) throw new Error("Token issuer is wrong.");
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(audience)) throw new Error("Token audience is wrong.");
  if (!(Number(claims.exp) * 1000 > Date.now())) throw new Error("Token has expired.");
  return claims;
}

// ---------- Google ----------

export function googleAuthUrl({ redirectUri, state, challenge }) {
  const q = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function googleExchange({ code, verifier, redirectUri }) {
  const clientId = env("GOOGLE_CLIENT_ID");
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: env("GOOGLE_CLIENT_SECRET"),
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    code_verifier: verifier,
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) throw new Error("Google sign-in failed.");
  const claims = await verifyIdToken(data.id_token, {
    jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
    issuers: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });
  return {
    email: String(claims.email || "").toLowerCase(),
    emailVerified: claims.email_verified === true || claims.email_verified === "true",
    name: claims.name || "",
  };
}

// ---------- Apple ----------

// Apple's client secret is a short-lived ES256 JWT signed with your private key.
export function appleClientSecret() {
  const key = env("APPLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = enc({ alg: "ES256", kid: env("APPLE_KEY_ID") });
  const body = enc({
    iss: env("APPLE_TEAM_ID"),
    iat: now,
    exp: now + 15552000, // 180 days (Apple's maximum is six months)
    aud: "https://appleid.apple.com",
    sub: env("APPLE_CLIENT_ID"),
  });
  const data = `${head}.${body}`;
  const sig = cryptoSign("sha256", Buffer.from(data), { key, dsaEncoding: "ieee-p1363" });
  return `${data}.${sig.toString("base64url")}`;
}

export function appleAuthUrl({ redirectUri, state }) {
  const q = new URLSearchParams({
    client_id: env("APPLE_CLIENT_ID"),
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "form_post",
    scope: "name email",
    state,
  });
  return `https://appleid.apple.com/auth/authorize?${q}`;
}

// `nameHint` is the optional name Apple sends only on the first sign-in.
export async function appleExchange({ code, redirectUri, nameHint }) {
  const clientId = env("APPLE_CLIENT_ID");
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: appleClientSecret(),
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  });
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) throw new Error("Apple sign-in failed.");
  const claims = await verifyIdToken(data.id_token, {
    jwksUrl: "https://appleid.apple.com/auth/keys",
    issuers: ["https://appleid.apple.com"],
    audience: clientId,
  });
  return {
    email: String(claims.email || "").toLowerCase(),
    emailVerified: claims.email_verified === true || claims.email_verified === "true",
    name: nameHint || "",
  };
}
