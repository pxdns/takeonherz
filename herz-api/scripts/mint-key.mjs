// Mint a Herz API key directly (bypasses the HTTP layer; needs the service role key).
//   npm run mint-key -- --author lax1dude --scopes publish,delete --note "laptop"
import { db } from "../lib/supabase.js";
import { generateKey } from "../lib/auth.js";

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

const author = arg("author");
if (!author) {
  console.error("Usage: npm run mint-key -- --author <name> [--scopes publish,delete] [--note text]");
  process.exit(1);
}
const scopes = arg("scopes", "publish").split(",").map((s) => s.trim());
const note = arg("note", null);

const { key, prefix, hash } = generateKey();
const { data, error } = await db()
  .from("api_keys")
  .insert({ author, key_prefix: prefix, key_hash: hash, scopes, note })
  .select("id, author, key_prefix, scopes, created_at")
  .single();

if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}

console.log("\n  API key (store it now — it will not be shown again):\n");
console.log("    " + key + "\n");
console.log("  record:", JSON.stringify(data, null, 2));
