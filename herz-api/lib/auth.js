import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./supabase.js";
import { HttpError } from "./http.js";

const KEY_PREFIX = "herz_";
const PREFIX_LEN = KEY_PREFIX.length + 8; // stored for display / lookup

export function bearer(req) {
  const h = req.headers["authorization"] || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : null;
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** True if the request carries the configured admin token (constant-time). */
export function isAdminRequest(req) {
  const token = bearer(req);
  const expected = process.env.HERZ_ADMIN_TOKEN;
  return Boolean(token && expected && safeEqual(token, expected));
}

/** Throws 401 unless the request carries the admin token. */
export function requireAdmin(req) {
  if (!process.env.HERZ_ADMIN_TOKEN) {
    throw new HttpError(500, "HERZ_ADMIN_TOKEN is not configured");
  }
  if (!isAdminRequest(req)) throw new HttpError(401, "Admin token required");
}

/**
 * Throws 401 unless the request carries the shared worker token — used by the
 * GitHub Actions build runner to report status back. The admin token also works.
 */
export function requireWorker(req) {
  const token = bearer(req);
  const expected = process.env.HERZ_WORKER_TOKEN;
  if (!expected) throw new HttpError(500, "HERZ_WORKER_TOKEN is not configured");
  if (token && (safeEqual(token, expected) || isAdminRequest(req))) return;
  throw new HttpError(401, "Worker token required");
}

export function hashKey(key) {
  return createHash("sha256").update(key).digest("hex");
}

/** Generate a new API key. Returns { key, prefix, hash } — `key` is shown once. */
export function generateKey() {
  const key = KEY_PREFIX + randomBytes(24).toString("hex");
  return { key, prefix: key.slice(0, PREFIX_LEN), hash: hashKey(key) };
}

/**
 * Resolve the API key on the request to its DB row.
 * Throws 401 if missing/unknown/revoked. Updates last_used_at (best effort).
 *
 * @param {string} scope  required scope, e.g. "publish" | "delete"
 * @returns {Promise<{id:string, author:string, scopes:string[]}>}
 */
export async function requireApiKey(req, scope) {
  const key = bearer(req);
  if (!key || !key.startsWith(KEY_PREFIX)) {
    throw new HttpError(401, "API key required (Authorization: Bearer herz_...)");
  }

  const { data, error } = await db()
    .from("api_keys")
    .select("id, author, scopes, revoked_at")
    .eq("key_hash", hashKey(key))
    .maybeSingle();

  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(401, "Unknown API key");
  if (data.revoked_at) throw new HttpError(401, "API key has been revoked");
  if (scope && !data.scopes.includes(scope)) {
    throw new HttpError(403, `API key lacks required scope: ${scope}`);
  }

  db()
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id)
    .then(() => {}, () => {});

  return { id: data.id, author: data.author, scopes: data.scopes };
}
