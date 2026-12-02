#!/usr/bin/env node
// Builds every Ankommen site into dist/<site>/, one folder per origin.
//
//   node scripts/build.mjs [--target local|prod] [--data <dir>] [--only <site>] [--check]
//
// For each site in config/sites.json it copies the site's sources (src/desk or
// src/office), the shared modules and the vendored browser runtime, writes the site's data
// module from <data>/, fills the {{...}} fields, writes the Cloudflare Pages _headers
// file, then runs the agentify-website skill's build_network.mjs on the network. With
// --check, it then reruns build_network.mjs --check to prove the output is stable. The target picks the origins partners use.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "vendor", "agentify-website");
const TEXT_FILES = /\.(html|js|mjs|json|hocon|tmpl|css|md|txt|svg|webmanifest)$/;

/**
 * Parse the command-line flags.
 *
 * :param argv: The arguments after the script name.
 * :return: {target, data, only, check}.
 */
function parseArgs(argv) {
  const args = { target: "local", data: join(ROOT, "data"), only: null, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === "--target") {
      args.target = argv[++i];
    } else if (flag === "--data") {
      args.data = join(process.cwd(), argv[++i]);
    } else if (flag === "--only") {
      args.only = argv[++i];
    } else if (flag === "--check") {
      args.check = true;
    } else {
      throw new Error(`Unknown flag ${flag}`);
    }
  }
  if (!["local", "prod"].includes(args.target)) {
    throw new Error("--target must be local or prod");
  }
  return args;
}

/**
 * Read a JSON file.
 *
 * :param path: The file path.
 * :return: The parsed value.
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * Replace every {{NAME}} in text; an unknown name is an error, so nothing ships half-filled.
 *
 * :param text: The template text.
 * :param fields: The values by name.
 * :param where: The file, for the error message.
 * :return: The filled text.
 */
function fill(text, fields, where) {
  return text.replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (match, name) => {
    if (!(name in fields)) {
      throw new Error(`${where}: no value for {{${name}}}`);
    }
    return String(fields[name]);
  });
}

/**
 * Fill the fields in every text file under a folder, and drop the .tmpl suffix.
 *
 * :param dir: The folder.
 * :param fields: The values by name.
 */
function fillTree(dir, fields) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "runtime") {
        fillTree(path, fields);
      }
      continue;
    }
    if (!TEXT_FILES.test(name)) {
      continue;
    }
    const text = readFileSync(path, "utf8");
    if (text.includes("{{")) {
      writeFileSync(path, fill(text, fields, relative(ROOT, path)));
    }
    if (name.endsWith(".tmpl")) {
      renameSync(path, path.slice(0, -".tmpl".length));
    }
  }
}

/**
 * The network URL other sites use for a site: its origin, then its network name.
 *
 * :param site: The site's config entry.
 * :param target: "local" or "prod".
 * :return: The URL.
 */
function networkUrl(site, target) {
  return `${site[target]}/${site.network}`;
}

/**
 * The fields every site's templates may use.
 *
 * :param config: config/sites.json.
 * :param id: The site id.
 * :param target: "local" or "prod".
 * :param data: The site's data (office or desk).
 * :return: The fields by name.
 */
function fieldsFor(config, id, target, data) {
  const site = config.sites[id];
  const fields = {
    NETWORK: site.network,
    FRONT: site.front,
    NETWORK_URL: networkUrl(site, target),
    ORIGIN: site[target],
    DESK_URL: `${config.sites.desk[target]}/`,
    CHECKED: data.checked,
  };
  for (const [otherId, other] of Object.entries(config.sites)) {
    fields[`URL_${otherId}`] = networkUrl(other, target);
    fields[`ORIGIN_${otherId}`] = other[target];
    fields[`TOOL_${otherId}`] = other.network;
  }
  if (site.kind === "office") {
    const office = data.office;
    Object.assign(fields, {
      SITE_NAME: office.name_en,
      SHORT_NAME: office.short_en,
      TOPIC_EN: office.topic_en,
      LEDE_EN: office.lede_en,
      PRIMARY: office.primary,
      FIRST_STEP: data.steps[0].id,
    });
  }
  return fields;
}

/**
 * The Content-Security-Policy for a site's pages (spec section 4: a visitor's key lives in
 * the page, so keep other script out). Scripts only from the site itself, with Trusted Types
 * enforced through the runtime's own policy; model requests may go to any HTTPS router the
 * visitor picks, or a model server on their own machine; frames only to the partner sites.
 *
 * :param partners: The origins this site frames (its partners' action bridges).
 * :param framedByAnyone: True for the action bridge, which any calling site frames.
 * :return: The policy text.
 */
function contentSecurityPolicy(partners, framedByAnyone) {
  const rules = [
    "default-src 'none'",
    "script-src 'self'",
    // The runtime adds its own <style> elements and style attributes.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
    `frame-src 'self'${partners.length ? ` ${partners.join(" ")}` : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "require-trusted-types-for 'script'",
    "trusted-types agentify-website",
  ];
  if (!framedByAnyone) {
    rules.push("frame-ancestors 'self'");
  }
  return rules.join("; ");
}

/**
 * Write the Cloudflare Pages _headers file: the pages' policy on every path (Pages serves
 * index.html for unknown paths too), with the bridge and the sandbox worker detached
 * from it and given their own, and CORS on the public agent files only.
 *
 * Pages applies rules in file order, and "! Name" removes what earlier rules added, so
 * each narrower rule comes after "/*".
 *
 * :param out: The built site folder.
 * :param network: The network name.
 * :param partners: The origins of the sites this one calls.
 */
function writeHeaders(out, network, partners) {
  const open = [
    "/agent-manifest.json",
    `/${network}.network.json`,
    "/links.json",
    "/agent-mcp.json",
    "/.well-known/nsdeploy.json",
    "/.well-known/nsdeploy-agent.json",
  ];
  const lines = [
    "/*",
    `  Content-Security-Policy: ${contentSecurityPolicy(partners, false)}`,
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  X-Content-Type-Options: nosniff",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()",
    // Other sites load the action bridge in a hidden frame: no frame-ancestors there.
    "/bridge/*",
    "  ! Content-Security-Policy",
    `  Content-Security-Policy: ${contentSecurityPolicy([], true)}`,
    // The skill's sandbox worker policy (bundle_and_hosting.md).
    "/runtime/sandbox-worker.js",
    "  ! Content-Security-Policy",
    "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
  ];
  for (const path of open) {
    lines.push(path, "  Access-Control-Allow-Origin: *");
  }
  lines.push("");
  writeFileSync(join(out, "_headers"), lines.join("\n"));
}

/**
 * Write the site's data as an ES module, so the page, the bridge and Node tests import it.
 *
 * :param out: The built site folder.
 * :param name: The module's export name.
 * :param data: The data.
 * :param file: The module file name.
 */
function writeDataModule(out, name, data, file) {
  mkdirSync(join(out, "data"), { recursive: true });
  const body = `// Generated by scripts/build.mjs from data/. Do not edit.\nexport const ${name} = ${JSON.stringify(data, null, 2)};\n`;
  writeFileSync(join(out, "data", file), body);
}

/**
 * Load the data one site publishes.
 *
 * :param dataDir: The data folder.
 * :param id: The site id.
 * :param site: The site's config entry.
 * :return: The data.
 */
function loadData(dataDir, id, site) {
  const path = site.kind === "desk" ? join(dataDir, "desk.json") : join(dataDir, "offices", `${id}.json`);
  if (!existsSync(path)) {
    throw new Error(`Missing data for ${id}: ${relative(ROOT, path)}`);
  }
  return readJson(path);
}

/**
 * Build one site.
 *
 * :param config: config/sites.json.
 * :param id: The site id.
 * :param args: The parsed flags.
 * :return: The build_network.mjs exit code.
 */
function buildSite(config, id, args) {
  const site = config.sites[id];
  const out = join(ROOT, "dist", id);
  rmSync(out, { recursive: true, force: true });
  cpSync(join(ROOT, "src", site.kind), out, { recursive: true });
  cpSync(join(ROOT, "src", "shared"), join(out, "shared"), { recursive: true });
  cpSync(join(SKILL, "runtime"), join(out, "runtime"), { recursive: true });
  const og = join(ROOT, "assets", "og", `${id}.png`);
  if (existsSync(og)) {
    cpSync(og, join(out, "og.png"));
  }
  const data = loadData(args.data, id, site);
  writeDataModule(out, site.kind === "desk" ? "DESK" : "OFFICE", data, site.kind === "desk" ? "desk.js" : "office.js");
  if (site.kind === "desk") {
    // The desk links each plan step to its office's page.
    const pages = {};
    for (const [otherId, other] of Object.entries(config.sites)) {
      if (other.kind === "office" && existsSync(join(args.data, "offices", `${otherId}.json`))) {
        const office = loadData(args.data, otherId, other).office;
        pages[otherId] = { url: `${other[args.target]}/`, name: office.name_en, network: other.network };
      }
    }
    writeDataModule(out, "OFFICE_PAGES", pages, "links.js");
  }
  fillTree(out, fieldsFor(config, id, args.target, data));
  renameSync(join(out, "network.hocon"), join(out, `${site.network}.hocon`));
  const partners = site.kind === "desk"
    ? Object.values(config.sites).filter((other) => other.kind === "office").map((other) => new URL(other[args.target]).origin)
    : [];
  writeHeaders(out, site.network, partners);
  const networkArgs = [
    join(SKILL, "scripts", "build_network.mjs"),
    join(out, `${site.network}.hocon`),
    "--manifest", join(out, "agent-manifest.json"),
  ];
  let run = spawnSync(process.execPath, networkArgs, { encoding: "utf8" });
  if (run.status === 0 && args.check) {
    // A second pass in check mode proves the generated files are stable and clean.
    run = spawnSync(process.execPath, [...networkArgs, "--check"], { encoding: "utf8" });
  }
  process.stdout.write(`\n== ${id} (${site[args.target]}/${site.network}) ==\n${run.stdout}${run.stderr}`);
  return run.status ?? 1;
}

const args = parseArgs(process.argv.slice(2));
const config = readJson(join(ROOT, "config", "sites.json"));
const ids = args.only ? [args.only] : Object.keys(config.sites);
let failed = 0;
for (const id of ids) {
  if (!config.sites[id]) {
    throw new Error(`Unknown site ${id}`);
  }
  if (buildSite(config, id, args) !== 0) {
    failed += 1;
  }
}
if (failed) {
  console.error(`\n${failed} site(s) failed the network build.`);
  process.exit(1);
}
console.log(`\nBuilt ${ids.length} site(s) for ${args.target}.`);
