import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHmac } from "crypto";
import { promisify } from "util";

// Password hashing (scrypt) and stateless signed session tokens.
// The session cookie holds { uid, exp } signed with SESSION_SECRET, so no
// session table is needed. Set SESSION_SECRET to 32+ random characters.

const scrypt = promisify(scryptCb);

export const SESSION_COOKIE = "oshudh_session";
const SESSION_MS = 30 * 24 * 3600 * 1000;
export const SESSION_MAX_AGE = SESSION_MS / 1000;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const [kind, salt, hex] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const got = await scrypt(password, salt, expected.length);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV !== "production") {
    return "dev-only-session-secret-do-not-use-in-production";
  }
  return null;
}

export function makeSessionToken(user) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET is not set");
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, exp: Date.now() + SESSION_MS })
  ).toString("base64url");
  const sig = createHmac("sha256", key).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

// Generic signed, expiring payloads (used for the OAuth state cookie).
export function signPayload(data, ttlMs) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET is not set");
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ttlMs })).toString("base64url");
  const sig = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readPayload(token) {
  const key = secret();
  if (!key || !token) return null;
  const [body, sig] = String(token).split(".");
  if (!body || !sig) return null;
  const expect = createHmac("sha256", key).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expect.length || !timingSafeEqual(given, expect)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function readSession(token) {
  const key = secret();
  if (!key || !token) return null;
  const [payload, sig] = String(token).split(".");
  if (!payload || !sig) return null;
  const expect = createHmac("sha256", key).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expect.length || !timingSafeEqual(given, expect)) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!data || typeof data.uid !== "string" || !(data.exp > Date.now())) return null;
  return data;
}
