import { db } from "./supabase.js";
import { HttpError } from "./http.js";

/**
 * Token-bucket rate limit backed by the `check_rate_limit` Postgres function
 * (see supabase/schema.sql). Fails open on infrastructure errors so a DB hiccup
 * never takes the API down.
 *
 * @param {string} bucket   identifier, e.g. `publish:herz_abc123` or `read:1.2.3.4`
 * @param {number} max      bucket capacity
 * @param {number} perSec   seconds to refill one token
 */
export async function limit(bucket, max, perSec) {
  let allowed = true;
  try {
    const { data, error } = await db().rpc("check_rate_limit", {
      p_bucket: bucket,
      p_max: max,
      p_refill_seconds: perSec,
    });
    if (error) {
      console.error("rate limit rpc error (failing open):", error.message);
      return;
    }
    allowed = data === true;
  } catch (e) {
    console.error("rate limit exception (failing open):", e.message);
    return;
  }
  if (!allowed) {
    throw new HttpError(429, "Rate limit exceeded — slow down");
  }
}
