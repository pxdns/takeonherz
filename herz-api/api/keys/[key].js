import { route, json, HttpError } from "../../lib/http.js";
import { db } from "../../lib/supabase.js";
import { requireAdmin } from "../../lib/auth.js";

/** Revoke a key by its `key_prefix` (herz_xxxxxxxx) or internal id. */
export default route({
  DELETE: async (req, res) => {
    requireAdmin(req);
    const id = req.query.key;
    const column = id.startsWith("herz_") ? "key_prefix" : "id";

    const { data, error } = await db()
      .from("api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq(column, id)
      .is("revoked_at", null)
      .select("id, author, key_prefix, revoked_at")
      .maybeSingle();
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, `No active key matching '${id}'`);

    json(res, 200, { revoked: data });
  },
});
