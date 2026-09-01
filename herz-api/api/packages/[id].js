import { supabase } from "../../lib/supabase.js";

const PUBLISH_TOKEN = process.env.HERZ_PUBLISH_TOKEN;

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

// Resolve by UUID (herz uuid field), internal Supabase id, or name@version
async function resolve(id) {
  if (id.includes("@")) {
    const [name, version] = id.split("@");
    return supabase
      .from("packages")
      .select("*")
      .eq("package_name", name)
      .eq("package_version", version)
      .maybeSingle();
  }

  // Try herz uuid field first
  const byUuid = await supabase
    .from("packages")
    .select("*")
    .eq("uuid", id)
    .maybeSingle();

  if (byUuid.data) return byUuid;

  // Fall back to internal id
  return supabase.from("packages").select("*").eq("id", id).maybeSingle();
}

export default async function handler(req, res) {
  cors(res);

  if (req.method === "OPTIONS") return res.status(204).end();

  const { id } = req.query;

  if (req.method === "GET") {
    const { data, error } = await resolve(id);
    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: `Package '${id}' not found` });
    return res.status(200).json({ package: data });
  }

  if (req.method === "DELETE") {
    const auth = req.headers["authorization"] ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token || token !== PUBLISH_TOKEN) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { data: existing, error: resolveErr } = await resolve(id);
    if (resolveErr) return res.status(500).json({ error: resolveErr.message });
    if (!existing) return res.status(404).json({ error: `Package '${id}' not found` });

    const { error } = await supabase.from("packages").delete().eq("id", existing.id);
    if (error) return res.status(500).json({ error: error.message });

    return res.status(200).json({ deleted: existing.id });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
