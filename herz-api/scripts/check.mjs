// Verify environment + Supabase wiring.  npm run check
import { db, hasSupabaseConfig, ARTIFACT_BUCKET, BUILD_BUCKET } from "../lib/supabase.js";

const line = (ok, label, extra = "") =>
  console.log(`  ${ok ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"}  ${label}${extra ? "  — " + extra : ""}`);

let allOk = true;
const need = (ok) => (allOk = allOk && ok, ok);

line(need(hasSupabaseConfig()), "SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set");
line(need(Boolean(process.env.HERZ_ADMIN_TOKEN)), "HERZ_ADMIN_TOKEN set");
line(need(Boolean(process.env.HERZ_WORKER_TOKEN)), "HERZ_WORKER_TOKEN set");
line(
  Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO),
  "GITHUB_TOKEN + GITHUB_REPO set (needed for POST /api/builds)",
);

if (hasSupabaseConfig()) {
  try {
    const { error } = await db().from("packages").select("id").limit(1);
    line(need(!error), "packages table reachable", error?.message || "");
  } catch (e) { line(need(false), "packages table reachable", e.message); }

  try {
    const { error } = await db().from("api_keys").select("id").limit(1);
    line(need(!error), "api_keys table reachable", error?.message || "");
  } catch (e) { line(need(false), "api_keys table reachable", e.message); }

  try {
    const { error } = await db().from("builds").select("id").limit(1);
    line(need(!error), "builds table reachable", error?.message || "");
  } catch (e) { line(need(false), "builds table reachable", e.message); }

  try {
    const { data, error } = await db().rpc("check_rate_limit", {
      p_bucket: "check:probe", p_max: 1000, p_refill_seconds: 1,
    });
    line(need(!error && typeof data === "boolean"), "check_rate_limit() function", error?.message || "");
  } catch (e) { line(need(false), "check_rate_limit() function", e.message); }

  try {
    const { data } = await db().storage.listBuckets();
    const names = new Set((data || []).map((b) => b.name));
    for (const b of [ARTIFACT_BUCKET, BUILD_BUCKET]) {
      line(need(names.has(b)), `storage bucket "${b}"`, names.has(b) ? "" : "not found");
    }
  } catch (e) { line(need(false), "storage buckets", e.message); }
}

console.log();
process.exit(allOk ? 0 : 1);
