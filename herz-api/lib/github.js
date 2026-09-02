import { HttpError } from "./http.js";

/**
 * Trigger the Herz build workflow on GitHub via workflow_dispatch.
 * Requires:
 *   GITHUB_TOKEN          PAT / fine-grained token with "Actions: write" on the repo
 *   GITHUB_REPO           "owner/repo", e.g. "pxdns/takeonherz"
 *   GITHUB_WORKFLOW_FILE  workflow filename (default "herz-build.yml")
 *   GITHUB_REF            branch to run on (default "main")
 */
export async function dispatchBuild(buildId) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  const workflow = process.env.GITHUB_WORKFLOW_FILE || "herz-build.yml";
  const ref = process.env.GITHUB_REF || "main";

  if (!token || !repo) {
    throw new HttpError(500, "GITHUB_TOKEN / GITHUB_REPO not configured");
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref, inputs: { build_id: buildId } }),
    },
  );

  if (res.status !== 204) {
    const text = await res.text().catch(() => "");
    throw new HttpError(502, `GitHub dispatch failed (${res.status}): ${text.slice(0, 300)}`);
  }
}
