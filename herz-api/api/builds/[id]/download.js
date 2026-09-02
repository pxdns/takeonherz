import { route, clientIp, HttpError } from "../../../lib/http.js";
import { db } from "../../../lib/supabase.js";
import { limit } from "../../../lib/ratelimit.js";

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default route({
  GET: async (req, res) => {
    await limit(`read:${clientIp(req)}`, 120, 1);
    if (!uuidRe.test(req.query.id)) throw new HttpError(404, "Build not found");

    const { data, error } = await db()
      .from("builds")
      .select("artifact_url, status")
      .eq("id", req.query.id)
      .maybeSingle();
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, `Build '${req.query.id}' not found`);
    if (!data.artifact_url) {
      throw new HttpError(409, `Build is '${data.status}' — no artifact available`);
    }
    res.setHeader("Location", data.artifact_url);
    res.status(302).end();
  },
});
