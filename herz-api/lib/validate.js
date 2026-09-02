import { z } from "zod";
import { HttpError } from "./http.js";

const nameRe = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/i;
const versionRe = /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/;

const strArray = z.array(z.string().min(1).max(200)).max(64);

export const publishSchema = z
  .object({
    package_name: z.string().regex(nameRe, "invalid package_name"),
    package_version: z.string().regex(versionRe, "invalid package_version"),
    herz_version: z.string().regex(versionRe, "invalid herz_version"),
    uuid: z.string().min(4).max(128),
    authors: z.array(z.string().min(1).max(80)).min(1).max(32),
    description: strArray.default([]),
    platform_target: z.string().max(80).nullish(),
    platform_target_version: z.string().max(80).nullish(),
    platform_author: z.string().max(80).nullish(),
    permissions: strArray.default([]),
    // Optional: request a signed upload slot for the package artifact.
    artifact_filename: z
      .string()
      .regex(/^[a-zA-Z0-9._-]{1,120}$/, "invalid artifact_filename")
      .nullish(),
    manifest: z.record(z.any()).nullish(),
  })
  .strict();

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

export const listQuerySchema = z.object({
  name: z.string().max(80).optional(),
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
