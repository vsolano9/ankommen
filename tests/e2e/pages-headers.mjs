// Applies each built site's Cloudflare Pages `_headers` file to local responses, so browser
// checks run under the same Content-Security-Policy and headers as production.
// serve_site.mjs ignores _headers; this adds them in the browser context instead.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Parse a Cloudflare Pages `_headers` file.
 *
 * :param text: The file text.
 * :return: [{pattern, unset: [name], headers: [[name, value]]}] in file order.
 */
export function parseHeaders(text) {
  const rules = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) {
      continue;
    }
    if (!/^\s/.test(raw)) {
      rules.push({ pattern: raw.trim(), unset: [], headers: [] });
      continue;
    }
    const line = raw.trim();
    if (!rules.length) {
      continue;
    }
    if (line.startsWith("! ")) {
      rules[rules.length - 1].unset.push(line.slice(2).trim());
      continue;
    }
    const colon = line.indexOf(":");
    if (colon > 0) {
      rules[rules.length - 1].headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
    }
  }
  return rules;
}

/**
 * Tell whether a `_headers` path pattern matches a request path. `*` matches any run of
 * characters, as on Cloudflare Pages.
 *
 * :param pattern: The rule's path pattern.
 * :param path: The request path.
 * :return: True on a match.
 */
export function matches(pattern, path) {
  const re = new RegExp(`^${pattern.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
  return re.test(path);
}

/**
 * The headers Pages would add to one path. Every matching rule applies in file order:
 * first its "! Name" lines remove what earlier rules added, then its headers are added,
 * joined by a comma to a value an earlier rule left.
 *
 * :param rules: Parsed rules.
 * :param path: The request path.
 * :return: {name: value}.
 */
export function headersFor(rules, path) {
  const out = {};
  for (const rule of rules) {
    if (!matches(rule.pattern, path)) {
      continue;
    }
    for (const name of rule.unset) {
      delete out[name.toLowerCase()];
    }
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase();
      out[key] = out[key] ? `${out[key]}, ${value}` : value;
    }
  }
  return out;
}

/**
 * Route every request to a local site origin through its `_headers` rules.
 *
 * :param context: A Playwright browser context.
 * :param root: The repository root.
 * :param config: config/sites.json.
 */
export async function applyPagesHeaders(context, root, config) {
  const byOrigin = new Map();
  for (const [id, site] of Object.entries(config.sites)) {
    const file = join(root, "dist", id, "_headers");
    if (existsSync(file)) {
      byOrigin.set(new URL(site.local).origin, parseHeaders(readFileSync(file, "utf8")));
    }
  }
  await context.route((url) => byOrigin.has(url.origin), async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch();
    const extra = headersFor(byOrigin.get(url.origin), url.pathname);
    await route.fulfill({ response, headers: { ...response.headers(), ...extra } });
  });
}
