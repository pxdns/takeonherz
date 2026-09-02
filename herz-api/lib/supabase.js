import { createClient } from "@supabase/supabase-js";

let client = null;

/**
 * Service-role Supabase client. Lazily created so that importing this module
 * (e.g. from scripts or the health check) does not throw before env is loaded.
 * Bypasses RLS — never expose this key or client to the browser.
 */
export function db() {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export function hasSupabaseConfig() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export const ARTIFACT_BUCKET = process.env.HERZ_ARTIFACT_BUCKET || "package-artifacts";
export const BUILD_BUCKET = process.env.HERZ_BUILD_BUCKET || "build-artifacts";
