import { supabase } from "../../lib/supabase.js";

const PUBLISH_TOKEN = process.env.HERZ_PUBLISH_TOKEN;

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export default async function handler(req, res) {
  cors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return handleList(req, res);
  }

  if (req.method === "POST") {
    return handlePublish(req, res);
  }

  return res.status(405).json({ error: "Method not allowed" });
}

async function handleList(req, res) {
  const { name, platform, author, limit = "20", page = "1" } = req.query;

  const pageSize = Math.min(parseInt(limit, 10) || 20, 100);
  const offset = (Math.max(parseInt(page, 10) || 1, 1) - 1) * pageSize;

  let query = supabase
    .from("packages")
    .select("id, package_name, package_version, herz_version, uuid, authors, description, platform_target, platform_target_version, permissions, published_at, download_url")
    .order("published_at", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (name) query = query.ilike("package_name", `%${name}%`);
  if (platform) query = query.eq("platform_target", platform);
  if (author) query = query.contains("authors", [author]);

  const { data, error, count } = await query;

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ packages: data, page: parseInt(page, 10), limit: pageSize });
}

async function handlePublish(req, res) {
  const auth = req.headers["authorization"] ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;

  if (!token || token !== PUBLISH_TOKEN) {
    return res.status(401).json({ error: "Unauthorized — provide a valid Bearer token" });
  }

  const body = req.body;

  const required = ["package_name", "package_version", "herz_version", "uuid", "authors"];
  for (const field of required) {
    if (!body[field]) {
      return res.status(400).json({ error: `Missing required field: ${field}` });
    }
  }

  // Check for duplicate
  const { data: existing } = await supabase
    .from("packages")
    .select("id")
    .eq("package_name", body.package_name)
    .eq("package_version", body.package_version)
    .maybeSingle();

  if (existing) {
    return res.status(409).json({ error: `Package ${body.package_name}@${body.package_version} already exists` });
  }

  const { data, error } = await supabase
    .from("packages")
    .insert({
      package_name: body.package_name,
      package_version: body.package_version,
      herz_version: body.herz_version,
      uuid: body.uuid,
      authors: body.authors,
      description: body.description ?? [],
      platform_target: body.platform_target ?? null,
      platform_target_version: body.platform_target_version ?? null,
      platform_author: body.platform_author ?? null,
      permissions: body.permissions ?? [],
      download_url: body.download_url ?? null,
      manifest: body,
    })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ package: data });
}
