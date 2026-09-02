import { route, json, readJson, clientIp, HttpError } from "../../lib/http.js";
import { db } from "../../lib/supabase.js";
import { requireApiKey } from "../../lib/auth.js";
import { limit } from "../../lib/ratelimit.js";
import { parse, buildSchema, listQuerySchema } from "../../lib/validate.js";
import { dispatchBuild } from "../../lib/github.js";

const COLUMNS =
  "id, platform, subplatforms, packages, platform_dir, gradle_task, status, " +
  "artifact_url, error, dispatched_at, created_at, updated_at";

export default route({
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1);
    const q = parse(listQuerySchema, req.query || {});
    const offset = (q.page - 1) * q.limit;

    const { data, error } = await db()
      .from("builds")
      .select(COLUMNS)
      .order("created_at", { ascending: false })
      .range(offset, offset + q.limit - 1);
    if (error) throw new HttpError(500, error.message);

    json(res, 200, { builds: data, page: q.page, limit: q.limit });
  },

  POST: async (req, res) => {
    const key = await requireApiKey(req, "publish");
    await limit(`build:${key.id}`, 10, 120); // 10 burst, +1 per 2 min

    const body = parse(buildSchema, await readJson(req));

    const { data: build, error } = await db()
      .from("builds")
      .insert({
        platform: body.platform,
        subplatforms: body.subplatforms,
        packages: body.packages,
        platform_dir: body.platform_dir ?? null,
        gradle_task: body.gradle_task ?? null,
        artifact_glob: body.artifact_glob ?? null,
        requested_by: key.id,
        status: "queued",
      })
      .select(COLUMNS)
      .single();
    if (error) throw new HttpError(500, error.message);

    try {
      await dispatchBuild(build.id);
      await db()
        .from("builds")
        .update({ dispatched_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", build.id);
      build.dispatched_at = new Date().toISOString();
    } catch (e) {
      await db()
        .from("builds")
        .update({ status: "failed", error: String(e.message || e), updated_at: new Date().toISOString() })
        .eq("id", build.id);
      throw e instanceof HttpError ? e : new HttpError(502, `dispatch failed: ${e.message}`);
    }

    json(res, 201, { build });
  },
});
