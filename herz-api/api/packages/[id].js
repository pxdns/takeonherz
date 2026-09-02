import { route, json, clientIp, HttpError } from "../../lib/http.js";
import { db, ARTIFACT_BUCKET } from "../../lib/supabase.js";
import { requireApiKey, isAdminRequest } from "../../lib/auth.js";
import { limit } from "../../lib/ratelimit.js";

/** Resolve `id` to a package row by herz uuid, internal id, or `name@version`. */
async function resolve(id) {
  const at = id.lastIndexOf("@");
  if (at > 0) {
    const name = id.slice(0, at);
    const version = id.slice(at + 1);
    return db()
      .from("packages")
      .select("*")
      .eq("package_name", name)
      .eq("package_version", version)
      .maybeSingle();
  }

  const byUuid = await db().from("packages").select("*").eq("uuid", id).maybeSingle();
  if (byUuid.data || byUuid.error) return byUuid;

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(id)) return { data: null, error: null };
  return db().from("packages").select("*").eq("id", id).maybeSingle();
}

export default route({
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1);
    const { data, error } = await resolve(req.query.id);
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, `Package '${req.query.id}' not found`);
    json(res, 200, { package: data });
  },

  DELETE: async (req, res) => {
    const isAdmin = isAdminRequest(req);

    let key = null;
    if (!isAdmin) key = await requireApiKey(req, "delete");

    const { data: pkg, error } = await resolve(req.query.id);
    if (error) throw new HttpError(500, error.message);
    if (!pkg) throw new HttpError(404, `Package '${req.query.id}' not found`);

    if (!isAdmin && !pkg.authors.includes(key.author)) {
      throw new HttpError(403, `"${key.author}" is not an author of this package`);
    }
    if (key) await limit(`delete:${key.id}`, 20, 30);

    const { error: delErr } = await db().from("packages").delete().eq("id", pkg.id);
    if (delErr) throw new HttpError(500, delErr.message);

    // Best-effort: remove the stored artifact for this version.
    db()
      .storage.from(ARTIFACT_BUCKET)
      .list(`${pkg.uuid}/${pkg.package_version}`)
      .then(({ data: files }) => {
        if (files?.length) {
          return db()
            .storage.from(ARTIFACT_BUCKET)
            .remove(files.map((f) => `${pkg.uuid}/${pkg.package_version}/${f.name}`));
        }
      })
      .catch(() => {});

    json(res, 200, { deleted: pkg.id });
  },
});
