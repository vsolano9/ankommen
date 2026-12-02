#!/usr/bin/env node
// Builds every site for its HTTPS origin and deploys each dist/<site>/ to its Cloudflare
// Pages project (the project name is the origin's first label, e.g. ankommen-desk).
//
//   node scripts/deploy.mjs [--only <site>]
//
// Needs wrangler logged in. Runs the unit tests, deploys to each project's staging alias,
// checks the staging desk in a browser, then deploys to production and checks it again.
// It stops at the first failure, so a broken build never reaches production.
// Rebuild for local afterwards (npm run build) before serving.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const onlyIndex = process.argv.indexOf("--only");
const only = onlyIndex > 0 ? process.argv[onlyIndex + 1] : null;

/**
 * Run a command, streaming its output; stop the deploy when it fails.
 *
 * :param command: The executable.
 * :param args: Its arguments.
 */
function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit", shell: command === "wrangler" && process.platform === "win32" });
  if (result.status !== 0) {
    console.error(`Failed: ${command} ${args.join(" ")}`);
    process.exit(result.status || 1);
  }
}

// The unit tests parse every page script: the build check alone does not run them, and
// one syntax error stops the assistant from loading.
run(process.execPath, ["--test", "tests/unit/"]);
run(process.execPath, [join(ROOT, "scripts", "build.mjs"), "--target", "prod", "--check", ...(only ? ["--only", only] : [])]);

/**
 * Upload every built site to one branch of its Pages project.
 *
 * :param branch: "staging" for the preview alias, "main" for production.
 */
function deployAll(branch) {
  for (const [id, site] of Object.entries(config.sites)) {
    if (only && id !== only) continue;
    const project = new URL(site.prod).hostname.split(".")[0];
    run("wrangler", ["pages", "deploy", join("dist", id), "--project-name", project, "--branch", branch, "--commit-dirty=true"]);
  }
}

// First the staging alias (https://staging.<project>.pages.dev, a preview that production
// visitors never see), checked in a browser; only then production, checked again.
deployAll("staging");
const desk = new URL(config.sites.desk.prod).hostname.split(".")[0];
const staging = `https://staging.${desk}.pages.dev`;
run(process.execPath, [join(ROOT, "tests", "e2e", "ui-check.mjs"), "--desk", staging]);
deployAll("main");
run(process.execPath, [join(ROOT, "tests", "e2e", "ui-check.mjs"), "--prod"]);
console.log("Deployed: staging checked, production checked. Run npm run build to restore the local build.");
