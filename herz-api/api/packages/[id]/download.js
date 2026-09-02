import { route, clientIp, HttpError } from "../../../lib/http.js";
import { db } from "../../../lib/supabase.js";
import { limit } from "../../../lib/ratelimit.js";

async function resolve(id) {
  const at = id.lastIndexOf("@");
  if (at > 0) {
    return db()
      .from("packages")
      .select("download_url")
      .eq("package_name", id.slice(0, at))
      .eq("package_version", id.slice(at + 1))
      .maybeSingle();
  }
  return db().from("packages").select("download_url").eq("uuid", id).maybeSingle();
}

export default route({
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1);
    const { data, error } = await resolve(req.query.id);
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, `Package '${req.query.id}' not found`);
    if (!data.download_url) throw new HttpError(404, "This package has no artifact");
    res.setHeader("Location", data.download_url);
    res.status(302).end();
  },
});
