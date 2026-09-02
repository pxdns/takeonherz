import { route, json, fail, readJson, clientIp, HttpError } from "../../lib/http.js";
import { db, ARTIFACT_BUCKET } from "../../lib/supabase.js";
import { requireApiKey } from "../../lib/auth.js";
import { limit } from "../../lib/ratelimit.js";
import { parse, publishSchema, listQuerySchema, manifestOf, KNOWN_PERMISSIONS } from "../../lib/validate.js";

const PUBLIC_COLUMNS =
  "id, package_name, package_version, herz_version, uuid, authors, description, " +
  "platform_target, platform_target_version, platform_author, resource_folders, " +
  "dependencies, permissions, assets, download_url, published_at";

export default route({
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1); // 120 burst, +1/sec

    const q = parse(listQuerySchema, req.query || {});
    const offset = (q.page - 1) * q.limit;

    let query = db()
      .from("packages")
      .select(PUBLIC_COLUMNS)
      .order("published_at", { ascending: false })
      .range(offset, offset + q.limit - 1);

    if (q.name) query = query.ilike("package_name", `%${escapeLike(q.name)}%`);
    if (q.platform) query = query.eq("platform_target", q.platform);
    if (q.author) query = query.contains("authors", [q.author]);

    const { data, error } = await query;
    if (error) throw new HttpError(500, error.message);

    json(res, 200, { packages: data, page: q.page, limit: q.limit });
  },

  POST: async (req, res) => {
    const key = await requireApiKey(req, "publish");
    await limit(`publish:${key.id}`, 30, 20); // 30 burst, +1 per 20s

    // Body is a herz-package.json manifest (+ optional artifact_filename).
    const body = parse(publishSchema, await readJson(req));
    const manifest = manifestOf(body);

    if (!body.authors.includes(key.author)) {
      throw new HttpError(
        403,
        `API key publishes as "${key.author}", which is not in the package's authors list`,
      );
    }

    const unknownPerms = body.permissions.filter((p) => !KNOWN_PERMISSIONS.includes(p));

    const { data: existing, error: dupErr } = await db()
      .from("packages")
      .select("id")
      .eq("package_name", body.package_name)
      .eq("package_version", body.package_version)
      .maybeSingle();
    if (dupErr) throw new HttpError(500, dupErr.message);
    if (existing) {
      return fail(
        res,
        409,
        `${body.package_name}@${body.package_version} already exists (versions are immutable)`,
      );
    }

    // Optional .hpckg upload slot.
    let upload = null;
    let downloadUrl = null;
    if (body.artifact_filename) {
      const path = `${body.uuid}/${body.package_version}/${body.artifact_filename}`;
      const { data: signed, error: sErr } = await db()
        .storage.from(ARTIFACT_BUCKET)
        .createSignedUploadUrl(path);
      if (sErr) throw new HttpError(500, `could not create upload URL: ${sErr.message}`);

      downloadUrl = db().storage.from(ARTIFACT_BUCKET).getPublicUrl(path).data.publicUrl;
      upload = {
        method: "PUT",
        url: signed.signedUrl,
        token: signed.token,
        path,
        note: "PUT the .hpckg bytes here, then it is served from download_url.",
      };
    }

    const row = {
      package_name: body.package_name,
      package_version: body.package_version,
      herz_version: body.herz_version,
      uuid: body.uuid,
      authors: body.authors,
      description: body.description,
      platform_target: body.platformTarget,
      platform_target_version: body.platformTargetVersion,
      platform_author: body.platformAuthor,
      resource_folders: body.resourceFolders,
      dependencies: body.dependencies,
      permissions: body.permissions,
      assets: body.assets,
      download_url: downloadUrl,
      manifest,
      published_by: key.id,
    };

    const { data, error } = await db().from("packages").insert(row).select(PUBLIC_COLUMNS).single();
    if (error) {
      if (error.code === "23505") return fail(res, 409, "Package already exists");
      throw new HttpError(500, error.message);
    }

    json(res, 201, {
      package: data,
      upload,
      ...(unknownPerms.length ? { warnings: [`unknown permissions: ${unknownPerms.join(", ")}`] } : {}),
    });
  },
});

// Escape LIKE wildcards so a search term can't inject them.
function escapeLike(s) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}
