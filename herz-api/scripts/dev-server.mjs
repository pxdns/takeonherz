// Local dev server that mimics Vercel's file-based routing + req/res helpers.
//   npm run dev   ->   http://localhost:3000
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const PORT = process.env.PORT || 3000;
const BASE = new URL("../api/", import.meta.url);
const PUBLIC = new URL("../public/", import.meta.url);

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json" };

// [method-matcher, path-regex, module, param-names]
const routes = [
  [/^(GET)$/, /^\/api\/health\/?$/, "health.js", []],
  [/^(GET|POST)$/, /^\/api\/packages\/?$/, "packages/index.js", []],
  [/^(GET)$/, /^\/api\/packages\/(.+)\/download\/?$/, "packages/[id]/download.js", ["id"]],
  [/^(GET|DELETE)$/, /^\/api\/packages\/(.+?)\/?$/, "packages/[id].js", ["id"]],
  [/^(GET|POST)$/, /^\/api\/keys\/?$/, "keys/index.js", []],
  [/^(DELETE)$/, /^\/api\/keys\/(.+?)\/?$/, "keys/[key].js", ["key"]],
  [/^(GET|POST)$/, /^\/api\/builds\/?$/, "builds/index.js", []],
  [/^(GET)$/, /^\/api\/builds\/(.+)\/download\/?$/, "builds/[id]/download.js", ["id"]],
  [/^(GET|POST|PATCH)$/, /^\/api\/builds\/(.+?)\/?$/, "builds/[id].js", ["id"]],
];

const handlerCache = new Map();
async function load(mod) {
  if (!handlerCache.has(mod)) {
    handlerCache.set(mod, (await import(new URL(mod, BASE))).default);
  }
  return handlerCache.get(mod);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = decodeURIComponent(url.pathname);

  res.status = (c) => { res.statusCode = c; return res; };

  let matched = null;
  for (const [methodRe, pathRe, mod, params] of routes) {
    const m = path.match(pathRe);
    if (!m) continue;
    if (!methodRe.test(req.method)) { matched = { methodNotAllowed: true }; continue; }
    const query = Object.fromEntries(url.searchParams);
    params.forEach((name, i) => (query[name] = m[i + 1]));
    matched = { mod, query };
    break;
  }

  if (!matched && req.method === "GET" && !path.startsWith("/api/")) {
    const rel = path === "/" ? "index.html" : path.replace(/^\/+/, "");
    try {
      const buf = await readFile(new URL(rel, PUBLIC));
      const ext = rel.slice(rel.lastIndexOf("."));
      res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
      res.status(200).end(buf);
      return;
    } catch { /* fall through to 404 */ }
  }

  if (!matched) { res.status(404).end(JSON.stringify({ error: "Not found" })); return; }
  if (matched.methodNotAllowed) { res.status(405).end(JSON.stringify({ error: "Method not allowed" })); return; }

  req.query = matched.query;

  const ct = req.headers["content-type"] || "";
  if (ct.includes("application/json")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    try { req.body = raw ? JSON.parse(raw) : {}; }
    catch { res.status(400).end(JSON.stringify({ error: "Invalid JSON body" })); return; }
  }

  try {
    const handler = await load(matched.mod);
    await handler(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).end(JSON.stringify({ error: "Internal error" }));
  }
});

server.listen(PORT, () => console.log(`herz-api dev server: http://localhost:${PORT}/api/health`));
