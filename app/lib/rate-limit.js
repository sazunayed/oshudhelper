// Per-IP rate limiting plus a global daily provider circuit-breaker for
// the API routes. Raises the cost of scripts draining the paid
// vision-model quota on the public endpoints.
//
// Store adapter: buckets and the budget counter live behind a small
// async store contract (hit / daily). Two implementations ship:
//   - in-memory (default): per serverless instance. IP rotation and
//     cold-start fan-out multiply the effective ceilings by the number
//     of live instances — the residual risk from the 2026-11-11 audit.
//   - shared REST store: used when RATE_LIMIT_STORE_URL and
//     RATE_LIMIT_STORE_TOKEN are set. Speaks the Upstash Redis REST
//     protocol, so any compatible endpoint (Upstash, Vercel KV) works.
//     If the shared store errors on a call, that call falls back to the
//     in-memory store rather than failing the request.
// Set a hard daily spend alert on the Google Cloud project as the
// backstop either way.

function clientIp(req) {
  // Vercel appends the real client IP as the LAST x-forwarded-for value;
  // the leftmost is attacker-controlled, so take the rightmost.
  const fwd = req.headers.get("x-forwarded-for") || "";
  return fwd.split(",").pop().trim() || req.headers.get("x-real-ip") || "unknown";
}

const MAX_BUCKETS = 10000;
const buckets = new Map();
const dailyCounts = new Map();

// Evict buckets whose window has fully expired; if the Map is still over
// the hard cap afterwards, evict oldest-first. Runs on every limiter call
// (including rejected ones) once the cap is crossed — cleanup is a cap,
// not a success-path trigger.
function cleanupBuckets(now) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [k, v] of buckets) {
    if (now - v.start > v.windowMs) buckets.delete(k);
  }
  if (buckets.size > MAX_BUCKETS) {
    const byAge = [...buckets.entries()].sort((a, b) => a[1].start - b[1].start);
    for (const [k] of byAge) {
      if (buckets.size <= MAX_BUCKETS) break;
      buckets.delete(k);
    }
  }
}

const memoryStore = {
  async hit(key, windowMs, consume) {
    const now = Date.now();
    cleanupBuckets(now);
    let b = buckets.get(key);
    if (!b || now - b.start > windowMs) {
      b = { start: now, count: 0, windowMs };
      buckets.set(key, b);
    }
    if (consume) b.count += 1;
    return {
      count: b.count,
      retryAfter: Math.max(1, Math.ceil((b.start + windowMs - now) / 1000)),
    };
  },
  async daily(key, ttlMs) {
    const now = Date.now();
    let d = dailyCounts.get(key);
    if (!d || now > d.expiresAt) {
      d = { count: 0, expiresAt: now + ttlMs };
      dailyCounts.set(key, d);
    }
    d.count += 1;
    return d.count;
  },
};

function restStore(baseUrl, token) {
  const url = baseUrl.replace(/\/+$/, "");
  async function command(cmd) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw new Error(`rate-limit store HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(`rate-limit store: ${data.error}`);
    return data.result;
  }
  return {
    async hit(key, windowMs, consume) {
      const k = `oshudh:rl:${key}`;
      let count;
      if (consume) {
        count = Number(await command(["INCR", k]));
        if (count === 1) await command(["PEXPIRE", k, windowMs]);
      } else {
        const v = await command(["GET", k]);
        count = v == null ? 0 : Number(v);
      }
      let pttl = Number(await command(["PTTL", k]));
      if (!Number.isFinite(pttl) || pttl < 0) pttl = windowMs;
      return { count, retryAfter: Math.max(1, Math.ceil(pttl / 1000)) };
    },
    async daily(key, ttlMs) {
      const k = `oshudh:${key}`;
      const count = Number(await command(["INCR", k]));
      if (count === 1) await command(["PEXPIRE", k, ttlMs]);
      return count;
    },
  };
}

function pickStore() {
  const url = process.env.RATE_LIMIT_STORE_URL;
  const token = process.env.RATE_LIMIT_STORE_TOKEN;
  if (url && token) {
    const remote = restStore(url, token);
    return {
      async hit(key, windowMs, consume) {
        try {
          return await remote.hit(key, windowMs, consume);
        } catch {
          return memoryStore.hit(key, windowMs, consume);
        }
      },
      async daily(key, ttlMs) {
        try {
          return await remote.daily(key, ttlMs);
        } catch {
          return memoryStore.daily(key, ttlMs);
        }
      },
    };
  }
  return memoryStore;
}

const store = pickStore();

async function overLimit(req, route, limits, count) {
  const ip = clientIp(req);
  for (const { limit, windowMs } of limits) {
    const r = await store.hit(`${route}:${ip}:${windowMs}`, windowMs, count);
    if (r.count > limit) {
      return { ok: false, retryAfter: r.retryAfter };
    }
  }
  return { ok: true };
}

// limits: [{ limit, windowMs }, ...] — every window must pass.
// Returns { ok: true } or { ok: false, retryAfter } (seconds).
// Counts the request against every window.
export async function rateLimit(req, route, limits) {
  return overLimit(req, route, limits, true);
}

// Same check without consuming budget. Routes peek first, run their cheap
// validation (JSON shape, declared type, size), and only then call
// rateLimit() — so malformed/rejected requests no longer burn the budget
// that legitimate requests behind the same shared IP need.
export async function peekRateLimit(req, route, limits) {
  return overLimit(req, route, limits, false);
}

// ---- Global provider-call circuit-breaker (per UTC day) ----
// Counts requests admitted to a provider call across ALL IPs and routes.
// Default ceiling is generous for a small public app and far below what
// an IP-rotating script would need to matter; tune with
// OSHUDH_DAILY_PROVIDER_CAP if real traffic ever approaches it. Shared
// across instances when the REST store is configured; per-instance
// otherwise.
const DEFAULT_DAILY_PROVIDER_CAP = 500;
const BUDGET_TTL_MS = 48 * 3600 * 1000;

export async function consumeProviderBudget() {
  const cap = Number(process.env.OSHUDH_DAILY_PROVIDER_CAP) || DEFAULT_DAILY_PROVIDER_CAP;
  const today = new Date().toISOString().slice(0, 10);
  const count = await store.daily(`provider-budget:${today}`, BUDGET_TTL_MS);
  return count <= cap;
}
