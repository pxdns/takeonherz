import { route, json, readJson, clientIp, HttpError } from "../../lib/http.js";
import { db, BUILD_BUCKET } from "../../lib/supabase.js";
import { requireWorker } from "../../lib/auth.js";
import { limit } from "../../lib/ratelimit.js";
import { parse, buildPatchSchema } from "../../lib/validate.js";

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getBuild(id, cols = "*") {
  if (!uuidRe.test(id)) return { data: null, error: null };
  return db().from("builds").select(cols).eq("id", id).maybeSingle();
}

export default route({
  // Public: build status + logs.
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1);
    const { data, error } = await getBuild(req.query.id);
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, `Build '${req.query.id}' not found`);
    json(res, 200, { build: data });
  },

  // Worker: request a signed upload slot for the compiled artifact.
  POST: async (req, res) => {
    requireWorker(req);
    const body = parse(buildPatchSchema, await readJson(req));
    if (!body.request_upload) throw new HttpError(400, "request_upload (filename) is required");

    const { data: build, error } = await getBuild(req.query.id, "id");
    if (error) throw new HttpError(500, error.message);
    if (!build) throw new HttpError(404, "Build not found");

    const path = `${build.id}/${body.request_upload}`;
    const { data: signed, error: sErr } = await db()
      .storage.from(BUILD_BUCKET)
      .createSignedUploadUrl(path);
    if (sErr) throw new HttpError(500, sErr.message);

    json(res, 200, {
      upload: { method: "PUT", url: signed.signedUrl, token: signed.token, path },
      artifact_url: db().storage.from(BUILD_BUCKET).getPublicUrl(path).data.publicUrl,
    });
  },

  // Worker: report progress / completion.
  PATCH: async (req, res) => {
    requireWorker(req);
    const body = parse(buildPatchSchema, await readJson(req));

    const { data: build, error } = await getBuild(req.query.id, "id");
    if (error) throw new HttpError(500, error.message);
    if (!build) throw new HttpError(404, "Build not found");

    const patch = { updated_at: new Date().toISOString() };
    if (body.status) patch.status = body.status;
    if (body.logs !== undefined) patch.logs = body.logs;
    if (body.error !== undefined) patch.error = body.error;
    if (body.artifact_path) {
      patch.artifact_url = db()
        .storage.from(BUILD_BUCKET)
        .getPublicUrl(body.artifact_path).data.publicUrl;
    }

    const { data, error: uErr } = await db()
      .from("builds")
      .update(patch)
      .eq("id", build.id)
      .select("id, status, artifact_url, updated_at")
      .single();
    if (uErr) throw new HttpError(500, uErr.message);

    json(res, 200, { build: data });
  },
});
