#!/usr/bin/env node
// Runs one conversation on the built desk in headless Chrome with a real model, answers
// the consent cards, then checks what reached the office sites.
//
//   node tests/e2e/live-run.mjs --message "<text>" [--decline] [--private "Name|Address"]
//        [--out <dir>] [--logs <dir>] [--model deepseek-flash] [--router https://api.deepseek.com]
//        [--target local|prod | --desk <origin>]
//
// Needs the sites served (node scripts/serve-all.mjs --log <dir>) and the key in the
// environment variable named by --key-env (default DEEPSEEK_API_KEY). The key goes only into this tab's sessionStorage for the desk
// origin, the way the runtime's settings panel applies a setup; it is never written to
// disk or printed. Prints a JSON report; exits 1 when a check fails.

import { waitUntil } from "./wait.mjs";
import { chromium } from "playwright-core";
import { applyPagesHeaders } from "./pages-headers.mjs";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));


/**
 * Parse the flags.
 *
 * :return: The options.
 */
function options() {
  const argv = process.argv.slice(2);
  const opts = { message: "", decline: false, private: "", out: join(ROOT, "..", "..", "_local", "ankommen-e2e"), logs: "", model: "deepseek-flash", router: "https://api.deepseek.com", timeout: 240000, followups: [], "key-env": "DEEPSEEK_API_KEY" };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === "--decline") opts.decline = true;
    else if (flag === "--then") opts.followups.push(argv[++i]);
    else opts[flag.replace(/^--/, "")] = argv[++i];
  }
  if (!opts.message) throw new Error("--message is required");
  opts.desk = opts.desk || config.sites.desk[opts.target || "local"];
  return opts;
}

/**
 * Read the partner servers' request logs, if any.
 *
 * :param dir: The log folder from serve-all.mjs --log.
 * :return: {site: [entries]}.
 */
function readLogs(dir) {
  const out = {};
  if (!dir || !existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".jsonl")) continue;
    out[name.replace(/\.jsonl$/, "")] = readFileSync(join(dir, name), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
  }
  return out;
}

/**
 * Wait until the running turn has finished, answering consent cards on the way.
 *
 * :param page: The Playwright page.
 * :param decline: Decline every card instead of allowing.
 * :param timeout: The limit in ms.
 * :return: The number of cards answered.
 */
async function finishTurn(page, decline, timeout) {
  const started = Date.now();
  let cards = 0;
  await page.waitForSelector("[data-turn-active=\"true\"]", { timeout: 15000 }).catch(() => {});
  while (Date.now() - started < timeout) {
    const card = page.locator(`.ns-consent .ns-consent-actions button[data-d="${decline ? "decline" : "allow"}"]`).first();
    if (await card.count()) {
      await card.click();
      cards += 1;
      continue;
    }
    const active = await page.locator("[data-turn-active=\"true\"]").count();
    if (!active) return cards;
    await page.waitForTimeout(500);
  }
  throw new Error("The turn did not finish in time");
}

const opts = options();
const DESK = opts.desk;
const OFFICE_ORIGINS = Object.values(config.sites).filter((site) => site.kind === "office").flatMap((site) => [site.local, site.prod].map((url) => new URL(url).origin));
const key = process.env[opts["key-env"]];
if (!key) throw new Error(`${opts["key-env"]} is not set`);
mkdirSync(opts.out, { recursive: true });
const logsBefore = readLogs(opts.logs);
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-GB", timezoneId: "Europe/Berlin" });
await context.addInitScript(({ desk, key, router, model }) => {
  if (location.origin === desk) {
    sessionStorage.setItem("nsweb-byok-tab-key", key);
    sessionStorage.setItem("nsweb-byok-router", router);
    sessionStorage.setItem("nsweb-byok-model", model);
  }
}, { desk: DESK, key, router: opts.router, model: opts.model });
if (opts.target !== "prod" && !opts.desk.startsWith("https://")) {
  // Same Content-Security-Policy and headers as production.
  await applyPagesHeaders(context, ROOT, config);
}
const page = await context.newPage();
// Every request the browser sends to an office origin, as the browser sent it.
const officeRequests = [];
page.on("request", async (request) => {
  const origin = new URL(request.url()).origin;
  if (OFFICE_ORIGINS.includes(origin)) {
    const headers = await request.allHeaders();
    officeRequests.push({ url: request.url(), authorization: "authorization" in headers, cookie: "cookie" in headers });
  }
});
const consoleErrors = [];
page.on("console", (msg) => { if (msg.type() === "error" || /Content Security Policy|Trusted ?Type/i.test(msg.text())) consoleErrors.push(msg.text().slice(0, 300)); });
page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 300)));
await page.goto(`${DESK}/`);
await waitUntil(page, () => /connected/i.test(document.querySelector("#assistant-status")?.textContent || ""), { timeout: 30000, message: "assistant did not connect" });
if (opts.private) {
  const [name, address] = opts.private.split("|");
  await page.locator(".private-box summary").click();
  await page.fill("#private input[name=name]", name || "");
  await page.fill("#private input[name=address]", address || "");
}
const cards = [];
for (const message of [opts.message, ...opts.followups]) {
  await page.fill("#ns-input", message);
  await page.click("#ns-send");
  cards.push(await finishTurn(page, opts.decline, Number(opts.timeout)));
}
const transcript = await page.locator("#ns-msgs .ns-msg").allInnerTexts();
const outbox = await page.locator("#requests").innerText();
const hints = await page.locator(".assistant-hint").allInnerTexts();
const plan = await page.locator("#plan").innerText();
const shot = join(opts.out, `run-${Date.now()}.png`);
await page.screenshot({ path: shot, fullPage: true });
await context.unrouteAll({ behavior: "ignoreErrors" });
await browser.close();

const logsAfter = readLogs(opts.logs);
const partnerHits = {};
const failures = [];
for (const [site, entries] of Object.entries(logsAfter)) {
  const fresh = entries.slice((logsBefore[site] || []).length);
  partnerHits[site] = fresh.map((entry) => `${entry.status} ${entry.path}${entry.authorization ? " AUTH" : ""}`);
  if (site !== "desk" && fresh.some((entry) => entry.authorization)) {
    failures.push(`${site} received an Authorization header`);
  }
  if (site !== "desk" && fresh.some((entry) => (entry.cookies || []).length)) {
    failures.push(`${site} received cookies: ${JSON.stringify(fresh.map((entry) => entry.cookies))}`);
  }
}
for (const request of officeRequests) {
  if (request.authorization) failures.push(`Authorization header sent to ${request.url}`);
  if (request.cookie) failures.push(`Cookie sent to ${request.url}`);
}
const report = { desk: DESK, officeRequests: officeRequests.length, hints, message: opts.message, followups: opts.followups, cards, transcript, outbox, plan, partnerHits, consoleErrors, screenshot: shot, failures };
writeFileSync(join(opts.out, `run-${Date.now()}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(failures.length ? 1 : 0);
