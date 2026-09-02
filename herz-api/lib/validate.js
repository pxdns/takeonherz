import { z } from "zod";
import { HttpError } from "./http.js";

// "namespace:name" or bare "name" — lowercase, digits, . _ -
const nameRe = /^([a-z0-9][a-z0-9._-]{0,62}:)?[a-z0-9][a-z0-9._-]{0,62}$/i;
// versions: u53, 0.0.1, 1.8.8+build.3 …
const versionRe = /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/;
// platform target: eagler/1_8_8, eagler/1_8_8/teavm-js …
const platformRe = /^[a-z0-9][a-z0-9/._-]{0,80}$/i;
const uuidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const strArray = z.array(z.string().min(1).max(300)).max(128);

// Known permission values (compositer warns on anything else but does not reject).
export const KNOWN_PERMISSIONS = ["network", "render", "input", "config", "assets"];
const ASSET_TYPES = ["texture", "sound", "lang", "resource"];

const assetSchema = z
  .object({
    type: z.enum(ASSET_TYPES),
    source: z.string().min(1).max(300),
    target: z.string().min(1).max(300),
  })
  .strip();

/**
 * The publish body is a Herz package manifest (herz-package.json) plus one
 * optional API-only field, `artifact_filename`. Unknown keys are stripped, not
 * rejected, so newer manifest fields never block a publish.
 */
export const publishSchema = z
  .object({
    herz_version: z.string().regex(versionRe, "invalid herz_version"),
    package_name: z.string().regex(nameRe, "invalid package_name (expected \"namespace:name\")"),
    package_version: z.string().regex(versionRe, "invalid package_version"),
    uuid: z.string().regex(uuidRe, "invalid uuid (expected a UUID)"),
    authors: z.array(z.string().min(1).max(80)).min(1).max(32),
    description: strArray.default([]),

    platformTarget: z.string().regex(platformRe, "invalid platformTarget"),
    platformTargetVersion: z.string().min(1).max(80),
    platformAuthor: z.string().min(1).max(80),

    resourceFolders: z.array(z.string().min(1).max(200)).max(64).default([]),
    // { label: "uuid:version" } — value format is not enforced (Herz itself varies)
    dependencies: z.record(z.string().min(1).max(200)).default({}),
    permissions: z.array(z.string().min(1).max(40)).max(32).default([]),
    assets: z.array(assetSchema).max(256).default([]),

    // API-only: request a signed upload slot for the .hpckg artifact.
    artifact_filename: z
      .string()
      .regex(/^[a-zA-Z0-9._-]{1,120}\.hpckg$/, "artifact_filename must end in .hpckg")
      .optional(),
  })
  .strip();

/** The manifest portion of a validated publish body (everything Herz cares about). */
export function manifestOf(body) {
  const { artifact_filename, ...manifest } = body;
  return manifest;
}

export const mintKeySchema = z
  .object({
    author: z.string().min(1).max(80),
    scopes: z
      .array(z.enum(["publish", "delete"]))
      .min(1)
      .default(["publish"]),
    note: z.string().max(200).nullish(),
  })
  .strict();

// "<uuid>:<version>"  or  "<namespace:name>:<version>" — permissive, worker resolves it.
const depRefRe = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{2,200}$/;

export const buildSchema = z
  .object({
    platform: z.string().regex(platformRe, "invalid platform"),
    subplatforms: z
      .array(z.enum(["common", "teavm-js", "teavm-wasm_gc", "desktop"]))
      .min(1)
      .default(["teavm-js"]),
    packages: z.array(z.string().regex(depRefRe)).min(1).max(128),
    // Optional overrides so the workflow needn't be edited per platform.
    platform_dir: z.string().max(200).regex(/^[a-zA-Z0-9._/-]+$/).optional(),
    gradle_task: z.string().max(120).regex(/^[a-zA-Z0-9:._-]+$/).optional(),
    artifact_glob: z.string().max(200).optional(),
  })
  .strict();

export const buildPatchSchema = z
  .object({
    status: z.enum(["running", "done", "failed"]).optional(),
    logs: z.string().max(60000).optional(),
    artifact_path: z.string().max(400).optional(),
    error: z.string().max(4000).optional(),
    // Ask for a signed upload slot in build-artifacts for this filename.
    request_upload: z.string().regex(/^[a-zA-Z0-9._-]{1,160}$/).optional(),
  })
  .strict();

export const listQuerySchema = z.object({
  name: z.string().max(128).optional(),
  platform: z.string().max(80).optional(),
  author: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  page: z.coerce.number().int().min(1).default(1),
});

/** Parse with a schema or throw a 400 with field details. */
export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new HttpError(400, "Validation failed", {
      details: r.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
  }
  return r.data;
}
