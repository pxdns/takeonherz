# herz-api

The package registry for Herz. Vercel serverless functions backed by Supabase
(Postgres + Storage).

- **Reads** are public.
- **Publishing / deleting** requires a per-author API key (`herz_…`), rate-limited.
- **Artifacts** (`.hpckg` files — zips the compositer unpacks) are uploaded
  straight to Supabase Storage via a signed URL, so they never pass through the
  API's request-body limit.

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | Environment + DB wiring check |
| `GET` | `/api/packages?name=&platform=&author=&page=&limit=` | — | List / search packages |
| `POST` | `/api/packages` | API key (`publish`) | Publish a new package version |
| `GET` | `/api/packages/:id` | — | Fetch by herz `uuid`, internal `id`, or `name@version` |
| `GET` | `/api/packages/:id/download` | — | 302 redirect to the artifact |
| `DELETE` | `/api/packages/:id` | API key (`delete`) or admin | Remove a version |
| `GET` | `/api/keys` | admin | List API keys (metadata only) |
| `POST` | `/api/keys` | admin | Mint a key — returned once |
| `DELETE` | `/api/keys/:keyPrefixOrId` | admin | Revoke a key |
| `GET` | `/api/builds` · `/api/builds/:id` | — | List builds / poll one |
| `POST` | `/api/builds` | API key (`publish`) | Request a compile — dispatches the GitHub Actions worker |
| `GET` | `/api/builds/:id/download` | — | 302 to the compiled client |
| `PATCH` `POST` | `/api/builds/:id` | worker token | Worker reports status / requests an upload slot |

`POST /api/packages` body **is a `herz-package.json` manifest** (the `HerzPackage`
record from `Herz-Compile/manifest`) plus one optional API-only field. Unknown
keys are stripped, not rejected. See `lib/validate.js` for the exact schema.

```jsonc
{
  "herz_version": "0.0.0",
  "package_name": "ada:example_package",   // "namespace:name"
  "package_version": "0.0.1",
  "uuid": "eda3c056-927e-4218-a26b-e21596014c4f",
  "authors": ["lax1dude"],                 // must include the API key's author
  "description": ["A mod for modders!!!"],
  "platformTarget": "eagler/1_8_8",        // camelCase — as the compositer reads it
  "platformTargetVersion": "u53",
  "platformAuthor": "lax1dude",
  "resourceFolders": ["herz"],
  "dependencies": { "ada:core": "f237331c-…:0.1.0" },  // { label: "uuid:version" }
  "permissions": ["render", "input"],      // known: network render input config assets
  "assets": [
    { "type": "texture", "source": "herz/logo.png", "target": "assets/minecraft/textures/logo.png" }
  ],
  "artifact_filename": "ada_example_package-0.0.1.hpckg"  // optional; must end .hpckg
}
```

Flat columns in the DB stay snake_case (`platform_target`, `resource_folders`);
`GET /api/packages/:id` returns the verbatim camelCase manifest under `manifest`.

When `artifact_filename` is present the `201` response includes:

```jsonc
"upload": { "method": "PUT", "url": "https://…signed…", "token": "…", "path": "…" }
```

`PUT` the file bytes to `upload.url`; afterwards it is served from the package's
`download_url`.

## First-time setup

### 1. Supabase project

1. Create a project at <https://supabase.com>.
2. **SQL Editor → New query →** paste all of [`supabase/schema.sql`](supabase/schema.sql) → Run.
   This creates the `packages`, `api_keys`, `rate_limits` tables, the
   `check_rate_limit()` function, and the public `package-artifacts` storage bucket.
3. **Project Settings → API**, copy:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret → `SUPABASE_SERVICE_ROLE_KEY`

### 2. Local env

```sh
cp .env.example .env
# fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
# generate an admin token:
node -e "console.log('adm_'+require('crypto').randomBytes(32).toString('hex'))"
# paste it as HERZ_ADMIN_TOKEN in .env

npm install
npm run check      # every line should say PASS
npm run dev        # http://localhost:3000/api/health
```

### 3. Mint a publishing key

```sh
npm run mint-key -- --author lax1dude --scopes publish,delete
# prints the herz_… key once — save it
```

Then:

```sh
curl -X POST http://localhost:3000/api/packages \
  -H "Authorization: Bearer herz_…" \
  -H "Content-Type: application/json" \
  -d '{"herz_version":"0.0.0","package_name":"ada:demo","package_version":"0.0.1","uuid":"eda3c056-927e-4218-a26b-e21596014c4f","authors":["lax1dude"],"platformTarget":"eagler/1_8_8","platformTargetVersion":"u53","platformAuthor":"lax1dude"}'
```

## Deploy to Vercel

```sh
npm i -g vercel        # or: npx vercel
vercel link            # pick / create the project (root dir = this folder)

# set env vars for Production (repeat with `preview` / `development` as needed):
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add HERZ_ADMIN_TOKEN production
vercel env add HERZ_WORKER_TOKEN production        # shared with the GitHub workflow
vercel env add HERZ_ARTIFACT_BUCKET production     # value: package-artifacts
vercel env add HERZ_BUILD_BUCKET production        # value: build-artifacts
vercel env add GITHUB_TOKEN production             # fine-grained PAT, Actions: write
vercel env add GITHUB_REPO production              # value: pxdns/takeonherz

vercel --prod
```

After deploy, `GET https://<deployment>/api/health` should return `{"ok":true}`.
Mint production keys against the live URL with the admin token, or run
`vercel env pull .env` and use `npm run mint-key` locally against the same DB.

## Builds (compile via GitHub Actions)

`POST /api/builds` records a job and triggers `.github/workflows/herz-build.yml`
(`workflow_dispatch`) with the build id. The workflow drops each package's
`.hpckg` into `<platform>/packages/`, runs Gradle (the compositer runs as part of
`classes`), uploads the client artifact, and `PATCH`es the build back to `done`
or `failed`.

Setup:

1. **API env** (above): `GITHUB_TOKEN` (fine-grained PAT with *Actions: write* on
   the repo), `GITHUB_REPO`, `HERZ_WORKER_TOKEN`.
2. **Repo secrets** (Settings → Secrets and variables → Actions):
   `HERZ_API_BASE` = `https://<deployment>`, `HERZ_WORKER_TOKEN` = same value as
   the API env var.
3. The workflow's **Collect artifact** step is a stub — set `artifact_glob` in the
   build request (or edit the step) to point at your platform's real client
   output (EPK / offline HTML / JS bundle).

```sh
curl -X POST https://<deployment>/api/builds \
  -H "Authorization: Bearer herz_…" -H "Content-Type: application/json" \
  -d '{"platform":"eagler/1_12_2","subplatforms":["teavm-js"],
       "packages":["<uuid>:<version>"]}'
# then poll:
curl https://<deployment>/api/builds/<id>
```

## Layout

```
api/            serverless functions (one file = one route)
lib/            shared: supabase client, http helpers, auth, validation, rate limit, github dispatch
scripts/        dev-server.mjs (local), mint-key.mjs, check.mjs
supabase/       schema.sql — run in the SQL editor (idempotent; re-run after updates)
public/         index.html — the docs page, served at /
```

The build workflow lives at repo root: `.github/workflows/herz-build.yml`.

## Behind a TLS-intercepting firewall (e.g. school/corporate network)

If `npm run check` shows `TypeError: fetch failed` / `SELF_SIGNED_CERT_IN_CHAIN`
but `curl` works, Node isn't trusting the network's proxy CA. Export it once:

```sh
mkdir -p herz-api/certs
security find-certificate -a -c "Knox" -p /Library/Keychains/System.keychain \
  > herz-api/certs/extra-ca.pem   # adjust the -c match to your proxy's CA name
```

`certs/` is gitignored. `scripts/run.mjs` auto-loads `certs/extra-ca.pem` as
`NODE_EXTRA_CA_CERTS`, so `npm run dev|check|mint-key` then just work. Vercel's
cloud has no such proxy, so production is unaffected.

## Notes / limits

- Rate limits are token buckets in Postgres (`rate_limits` row per bucket); they
  **fail open** if the DB call errors. Tune the numbers in `api/*` (`limit(...)`).
- Package versions are immutable — re-publishing `name@version` returns `409`.
- Deleting a package best-effort removes its stored artifact.
- API keys are stored as SHA-256 hashes; the raw key is shown only at creation.
- The `rate_limits` table grows one row per distinct bucket; add a periodic
  cleanup (e.g. a Supabase cron deleting rows older than a day) if it matters.
