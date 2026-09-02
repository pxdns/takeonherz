/** Shared HTTP helpers: CORS, JSON responses, method dispatch, client IP. */

export function cors(res, methods = "GET, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", `${methods}, OPTIONS`);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
}

export function json(res, status, body) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export function fail(res, status, message, extra) {
  json(res, status, { error: message, ...(extra || {}) });
}

/** An error a handler can throw to produce a specific HTTP response. */
export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/**
 * Wrap a handler: applies CORS, answers OPTIONS, routes by method, and turns
 * HttpError / unexpected errors into clean JSON responses.
 *
 * @param {Record<string, (req, res) => Promise<void>>} methods
 */
export function route(methods) {
  const allow = Object.keys(methods).join(", ");
  return async function handler(req, res) {
    cors(res, allow);
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    const fn = methods[req.method];
    if (!fn) {
      fail(res, 405, `Method not allowed. Allowed: ${allow}`);
      return;
    }
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        fail(res, err.status, err.message, err.extra);
        return;
      }
      console.error("Unhandled error:", err);
      fail(res, 500, "Internal error");
    }
  };
}

export function clientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length) return xff.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

/** Vercel usually parses JSON bodies; fall back to reading the stream. */
export async function readJson(req) {
  if (req.body !== undefined && req.body !== null && typeof req.body !== "string") {
    return req.body;
  }
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) {
    raw = await new Promise((resolve, reject) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  }
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body is not valid JSON");
  }
}
