import { route, json } from "../lib/http.js";
import { db, hasSupabaseConfig, ARTIFACT_BUCKET, BUILD_BUCKET } from "../lib/supabase.js";

export default route({
  GET: async (req, res) => {
    const checks = {
      supabase_env: hasSupabaseConfig(),
      admin_token_env: Boolean(process.env.HERZ_ADMIN_TOKEN),
      worker_token_env: Boolean(process.env.HERZ_WORKER_TOKEN),
      github_env: Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO),
      db: false,
      builds_table: false,
      rate_limit_fn: false,
      artifact_bucket: false,
      build_bucket: false,
    };

    if (checks.supabase_env) {
      try {
        const { error } = await db().from("packages").select("id").limit(1);
        checks.db = !error;
      } catch { /* leave false */ }

      try {
        const { error } = await db().from("builds").select("id").limit(1);
        checks.builds_table = !error;
      } catch { /* leave false */ }

      try {
        const { error } = await db().rpc("check_rate_limit", {
          p_bucket: "health:probe",
          p_max: 1000,
          p_refill_seconds: 1,
        });
        checks.rate_limit_fn = !error;
      } catch { /* leave false */ }

      try {
        const { data } = await db().storage.listBuckets();
        const names = new Set((data || []).map((b) => b.name));
        checks.artifact_bucket = names.has(ARTIFACT_BUCKET);
        checks.build_bucket = names.has(BUILD_BUCKET);
      } catch { /* leave false */ }
    }

    // Core registry must be healthy; build wiring is reported but not required.
    const core = ["supabase_env", "admin_token_env", "db", "rate_limit_fn", "artifact_bucket"];
    const ok = core.every((k) => checks[k]);
    json(res, ok ? 200 : 503, { ok, checks });
  },
});
