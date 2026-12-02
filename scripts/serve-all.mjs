#!/usr/bin/env node
// Serves every built site (dist/<site>/) on its local origin from config/sites.json,
// with the skill's serve_site.mjs, which sends the CORS header on the public agent files.
//
//   node scripts/serve-all.mjs [--log <dir>]
//
// Stops all servers on Ctrl+C or when this process ends. With --log, each server writes
// one JSON line per request (path, status, Origin, whether an Authorization header was
// sent, cookie names; never a key) to <dir>/<site>.jsonl.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SERVE = join(ROOT, "vendor", "agentify-website", "scripts", "serve_site.mjs");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const logIndex = process.argv.indexOf("--log");
const logDir = logIndex > 0 ? process.argv[logIndex + 1] : null;
if (logDir) {
  mkdirSync(logDir, { recursive: true });
}

const children = [];
for (const [id, site] of Object.entries(config.sites)) {
  const dir = join(ROOT, "dist", id);
  if (!existsSync(dir)) {
    console.error(`dist/${id} is missing (run npm run build): not served.`);
    continue;
  }
  const url = new URL(site.local);
  const host = url.hostname === "[::1]" ? "::1" : "127.0.0.1";
  const args = [SERVE, dir, "--port", url.port, "--host", host];
  if (url.hostname !== "[::1]") {
    args.push("--open-as", url.hostname);
  }
  if (logDir) {
    args.push("--log", join(logDir, `${id}.jsonl`));
  }
  const child = spawn(process.execPath, args, { stdio: ["ignore", "inherit", "inherit"] });
  children.push(child);
}

/**
 * Stop every server, then exit.
 */
function stopAll() {
  for (const child of children) {
    child.kill();
  }
  process.exit(0);
}

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
