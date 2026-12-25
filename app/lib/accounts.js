import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { dbGet, dbSet, StoreUnavailableError } from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  makeSessionToken,
  readSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_SAVED = 50; // saved prescriptions kept per account
const MAX_MEDS = 30; // medicines per saved prescription

const isProd = () => process.env.NODE_ENV === "production";

export function parseCredentials(body, { newAccount }) {
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (newAccount) {
    if (password.length < 8 || password.length > 200) {
      return { error: "Password must be 8 to 200 characters." };
    }
  } else if (!password) {
    return { error: "Enter your password." };
  }
  return { email, password };
}

export function publicUser(rec) {
  return {
    id: rec.id,
    email: rec.email,
    name: rec.name || "",
    phone: rec.phone || "",
  };
}

// Name and phone are optional profile fields. Phone accepts digits, spaces,
// +, - and brackets only.
export function cleanProfile(input) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const phone = typeof input?.phone === "string" ? input.phone.trim() : "";
  if (name.length > 80) return { error: "Name is too long." };
  if (phone.length > 20 || !/^[+0-9 ()-]*$/.test(phone)) {
    return { error: "Enter a valid phone number." };
  }
  return { name, phone };
}

export async function updateProfile(uid, profile) {
  const rec = await dbGet(`oshudh:user:id:${uid}`);
  if (!rec) return null;
  const next = { ...rec, name: profile.name, phone: profile.phone };
  await dbSet(`oshudh:user:id:${uid}`, next);
  return publicUser(next);
}

export async function createAccount(email, password, profile = {}) {
  const emailKey = `oshudh:user:email:${email}`;
  if (await dbGet(emailKey)) {
    return { error: "An account with this email already exists.", status: 409 };
  }
  const user = {
    id: randomUUID(),
    email,
    passHash: await hashPassword(password),
    name: profile.name || "",
    phone: profile.phone || "",
    createdAt: new Date().toISOString(),
  };
  await dbSet(`oshudh:user:id:${user.id}`, user);
  await dbSet(emailKey, user.id);
  return { user };
}

// Same error for a missing account and a wrong password.
export async function checkLogin(email, password) {
  const uid = await dbGet(`oshudh:user:email:${email}`);
  const rec = uid ? await dbGet(`oshudh:user:id:${uid}`) : null;
  if (!rec || !rec.passHash) return null; // Google/Apple-only accounts have no password
  return (await verifyPassword(password, rec.passHash)) ? rec : null;
}

export async function currentUser(req) {
  const sess = readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!sess) return null;
  const rec = await dbGet(`oshudh:user:id:${sess.uid}`);
  return rec ? publicUser(rec) : null;
}

// Find or create the account for a verified Google/Apple email. An existing
// account with the same email is linked, so one person keeps one account.
export async function signInWithProvider(provider, { email, name }) {
  const emailKey = `oshudh:user:email:${email}`;
  const existingId = await dbGet(emailKey);
  if (existingId) {
    const rec = await dbGet(`oshudh:user:id:${existingId}`);
    // Email addresses are not verified at password sign-up, so a password
    // account must not be linked to a provider login. That would let someone
    // who registered your address take over your later Google/Apple sign-in.
    if (rec.passHash && !(rec.providers || []).includes(provider)) {
      throw new Error("email_in_use");
    }
    const providers = Array.from(new Set([...(rec.providers || []), provider]));
    const next = { ...rec, providers, name: rec.name || name || "" };
    await dbSet(`oshudh:user:id:${rec.id}`, next);
    return next;
  }
  const user = {
    id: randomUUID(),
    email,
    passHash: null,
    providers: [provider],
    name: name || "",
    phone: "",
    createdAt: new Date().toISOString(),
  };
  await dbSet(`oshudh:user:id:${user.id}`, user);
  await dbSet(emailKey, user.id);
  return user;
}

export function attachSession(res, user) {
  res.cookies.set(SESSION_COOKIE, makeSessionToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd(),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

export function clearSession(res) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd(),
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function failure(err) {
  if (err instanceof StoreUnavailableError) {
    return NextResponse.json(
      { error: "Saving is not set up on this server yet." },
      { status: 503 }
    );
  }
  console.error("accounts:", err);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}

/* ---------- saved prescriptions ---------- */

const rxKey = (uid) => `oshudh:rx:${uid}`;

// Keeps only the medicine fields we need, with length caps. Never stores
// the photo or any other field the client sends.
export function cleanMedicines(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_MEDS) {
    return null;
  }
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : null);
  const out = [];
  for (const m of input) {
    const name = text(m?.name, 120);
    if (!name) continue;
    const s = m.schedule && typeof m.schedule === "object" ? m.schedule : {};
    const slot = (k) => text(s[k], 80) || "none";
    out.push({
      name,
      strength: text(m.strength, 40),
      schedule_raw: text(m.schedule_raw, 40) || "",
      schedule: { morning: slot("morning"), noon: slot("noon"), night: slot("night") },
      instruction_note: text(m.instruction_note, 200),
      duration: text(m.duration, 80),
      confidence: ["high", "medium", "low"].includes(m.confidence) ? m.confidence : null,
    });
  }
  return out.length ? out : null;
}

export async function listSaved(uid) {
  return (await dbGet(rxKey(uid))) || [];
}

export async function addSaved(uid, medicines) {
  const list = await listSaved(uid);
  const item = { id: randomUUID(), savedAt: new Date().toISOString(), medicines };
  await dbSet(rxKey(uid), [item, ...list].slice(0, MAX_SAVED));
  return item;
}

export async function removeSaved(uid, id) {
  const list = await listSaved(uid);
  await dbSet(rxKey(uid), list.filter((i) => i.id !== id));
}
