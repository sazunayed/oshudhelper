import { promises as fs } from "fs";
import path from "path";

// Small key-value store for accounts and saved prescriptions.
//  - Production: an Upstash-compatible REST store, set with
//    DATA_STORE_URL and DATA_STORE_TOKEN (same protocol as rate-limit.js).
//  - Development only: a JSON file under app/.data (git-ignored).
// In production with no store configured, saving refuses rather than
// pretending to keep data.

export class StoreUnavailableError extends Error {
  constructor() {
    super("Storage is not configured on this server.");
    this.name = "StoreUnavailableError";
  }
}

function restStore(url, token) {
  const base = url.replace(/\/+$/, "");
  async function command(cmd) {
    const res = await fetch(base, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw new Error(`data store HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(`data store: ${data.error}`);
    return data.result;
  }
  return {
    async get(key) {
      const v = await command(["GET", key]);
      return v == null ? null : JSON.parse(v);
    },
    async set(key, value) {
      await command(["SET", key, JSON.stringify(value)]);
    },
  };
}

const DEV_FILE = path.join(process.cwd(), ".data", "db.json");

async function readDevFile() {
  try {
    return JSON.parse(await fs.readFile(DEV_FILE, "utf8"));
  } catch {
    return {};
  }
}

const devStore = {
  async get(key) {
    const db = await readDevFile();
    return key in db ? db[key] : null;
  },
  async set(key, value) {
    const db = await readDevFile();
    db[key] = value;
    await fs.mkdir(path.dirname(DEV_FILE), { recursive: true });
    await fs.writeFile(DEV_FILE, JSON.stringify(db));
  },
};

function pickStore() {
  const url = process.env.DATA_STORE_URL;
  const token = process.env.DATA_STORE_TOKEN;
  if (url && token) return restStore(url, token);
  if (process.env.NODE_ENV !== "production") return devStore;
  return null;
}

export async function dbGet(key) {
  const store = pickStore();
  if (!store) throw new StoreUnavailableError();
  return store.get(key);
}

export async function dbSet(key, value) {
  const store = pickStore();
  if (!store) throw new StoreUnavailableError();
  return store.set(key, value);
}
