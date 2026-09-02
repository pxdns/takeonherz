import { route, json } from "../lib/http.js";
import { db, hasSupabaseConfig, ARTIFACT_BUCKET } from "../lib/supabase.js";

export default route({
  GET: async (req, res) => {
    const checks = {
      supabase_env: hasSupabaseConfig(),
      admin_token_env: Boolean(process.env.HERZ_ADMIN_TOKEN),
      db: false,
      rate_limit_fn: false,
      artifact_bucket: false,
    };

    if (checks.supabase_env) {
      try {
        const { error } = await db().from("packages").select("id").limit(1);
        checks.db = !error;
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
        checks.artifact_bucket = Boolean(data?.some((b) => b.name === ARTIFACT_BUCKET));
      } catch { /* leave false */ }
    }

    const ok = Object.values(checks).every(Boolean);
    json(res, ok ? 200 : 503, { ok, checks });
  },
});
