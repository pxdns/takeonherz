import { route, json, readJson, HttpError } from "../../lib/http.js";
import { db } from "../../lib/supabase.js";
import { requireAdmin, generateKey } from "../../lib/auth.js";
import { parse, mintKeySchema } from "../../lib/validate.js";

export default route({
  // List keys (metadata only — never the secret).
  GET: async (req, res) => {
    requireAdmin(req);
    const { data, error } = await db()
      .from("api_keys")
      .select("id, author, key_prefix, scopes, note, created_at, last_used_at, revoked_at")
      .order("created_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    json(res, 200, { keys: data });
  },

  // Mint a new key. The raw key is returned exactly once.
  POST: async (req, res) => {
    requireAdmin(req);
    const body = parse(mintKeySchema, await readJson(req));
    const { key, prefix, hash } = generateKey();

    const { data, error } = await db()
      .from("api_keys")
      .insert({
        author: body.author,
        key_prefix: prefix,
        key_hash: hash,
        scopes: body.scopes,
        note: body.note ?? null,
      })
      .select("id, author, key_prefix, scopes, note, created_at")
      .single();
    if (error) throw new HttpError(500, error.message);

    json(res, 201, {
      key, // shown once — store it now
      record: data,
    });
  },
});
