import "server-only";

/**
 * Fixed-window rate limiter.
 * - Upstash Redis (REST API, no SDK) when UPSTASH_REDIS_REST_URL/TOKEN are set: shared by all
 *   serverless instances, so use it in production.
 * - In-memory fallback otherwise: fine for local development and a single server.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Milliseconds until the window resets. */
  retryAfterMs: number;
}

export interface RateLimitRule {
  /** Namespace, e.g. "login". */
  name: string;
  limit: number;
  windowMs: number;
}

// ── In-memory store ──
const memory = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, rule: RateLimitRule): RateLimitResult {
  const now = Date.now();
  // Opportunistic cleanup so the map cannot grow forever.
  if (memory.size > 10_000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { allowed: true, remaining: rule.limit - 1, retryAfterMs: rule.windowMs };
  }
  entry.count += 1;
  return {
    allowed: entry.count <= rule.limit,
    remaining: Math.max(0, rule.limit - entry.count),
    retryAfterMs: entry.resetAt - now,
  };
}

// ── Upstash store ──
async function upstashHit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  // INCR, set expiry only on the first hit (NX), then read the remaining TTL.
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", key],
      ["PEXPIRE", key, String(rule.windowMs), "NX"],
      ["PTTL", key],
    ]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash rate limit failed: ${res.status}`);
  const [incr, , ttl] = (await res.json()) as [{ result: number }, unknown, { result: number }];
  const count = incr.result;
  return {
    allowed: count <= rule.limit,
    remaining: Math.max(0, rule.limit - count),
    retryAfterMs: ttl.result > 0 ? ttl.result : rule.windowMs,
  };
}

const upstashConfigured = (): boolean =>
  Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

/** Count one hit for `identifier` under `rule`. Fails open (allows) if Redis is unreachable. */
export async function rateLimit(rule: RateLimitRule, identifier: string): Promise<RateLimitResult> {
  const key = `rl:${rule.name}:${identifier}`;
  if (!upstashConfigured()) return memoryHit(key, rule);
  try {
    return await upstashHit(key, rule);
  } catch (error) {
    console.error(error);
    return memoryHit(key, rule);
  }
}

/** Shared rules. */
export const RATE_LIMITS = {
  /** 5 login attempts per 15 minutes per IP + email (Section 6.1). */
  login: { name: "login", limit: 5, windowMs: 15 * 60_000 },
  /** Password-reset emails: 3 per hour per IP + email. */
  passwordReset: { name: "pwreset", limit: 3, windowMs: 60 * 60_000 },
  /** Photo / music uploads: 60 per 10 minutes per user (Section 12). */
  upload: { name: "upload", limit: 60, windowMs: 10 * 60_000 },
  /** Short Google Maps link lookups: 30 per 10 minutes per user. */
  mapsResolve: { name: "maps-resolve", limit: 30, windowMs: 10 * 60_000 },
  /** RSVP submissions: 10 per 10 minutes per guest code (Section 7.4)… */
  rsvpGuest: { name: "rsvp-guest", limit: 10, windowMs: 10 * 60_000 },
  /** …and 30 per 10 minutes per IP (a family may share one connection). */
  rsvpIp: { name: "rsvp-ip", limit: 30, windowMs: 10 * 60_000 },
  /** Public replies create guests: 5 per hour per IP. */
  rsvpPublic: { name: "rsvp-public", limit: 5, windowMs: 60 * 60_000 },
  /** Guest list exports: 20 per 10 minutes per user (each one reads the whole list). */
  export: { name: "export", limit: 20, windowMs: 10 * 60_000 },
  /** Reading an uploaded guest spreadsheet: 30 per 10 minutes per user. */
  importParse: { name: "import-parse", limit: 30, windowMs: 10 * 60_000 },
  /** Open tracking: 30 per 10 minutes per IP + guest code. */
  open: { name: "open", limit: 30, windowMs: 10 * 60_000 },
} satisfies Record<string, RateLimitRule>;

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}
