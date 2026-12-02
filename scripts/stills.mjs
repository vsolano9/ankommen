#!/usr/bin/env node
// Captures curated stills of the live sites for the README and the Devpost gallery
// (1500x1000, 3:2), without an AI key: the desk with a filled situation, the plan, the
// outbox with a blocked request, and an office page with its glance strip and builder box.
//
//   node scripts/stills.mjs [--out <dir>] [--target prod|local]

import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const arg = (name, fallback) => (process.argv.indexOf(name) > 0 ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const OUT = arg("--out", join(ROOT, "docs", "submission", "stills"));
const TARGET = arg("--target", "prod");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--lang=de-DE"] });
const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1, locale: "en-GB", timezoneId: "Europe/Berlin" });
await context.addInitScript(() => {
  document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.zoom = "1.1"; });
});
const page = await context.newPage();

/**
 * Scroll so an element's top sits near the top of the view, then wait for paint.
 *
 * :param selector: The element.
 * :param offset: Pixels above it.
 */
async function top(selector, offset = 16) {
  await page.evaluate(({ selector, offset }) => {
    const el = document.querySelector(selector);
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - offset);
  }, { selector, offset });
  await page.waitForTimeout(400);
}

await page.goto(`${config.sites.desk[TARGET]}/`);
await page.waitForTimeout(2500);
await page.check("input[name=group][value=non_eu]");
await page.check("input[name=activity][value=employee]");
await page.fill("input[name=move_in]", "2027-02-01");
await page.fill("input[name=start]", "2027-02-15");
await page.dispatchEvent("#situation", "change");
await page.fill("input[name=visa_expiry]", "2027-04-30");
await page.dispatchEvent("#situation", "change");
await page.evaluate(() => document.activeElement?.blur());
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(500);
await page.screenshot({ path: join(OUT, "01-desk.png") });

await top("#plan-heading");
await page.screenshot({ path: join(OUT, "02-plan.png") });

await page.locator(".private-box summary").click();
await page.fill("#private input[name=name]", "Maria Santos");
await page.fill("#private input[name=address]", "Kastanienallee 12, 10435 Berlin");
await page.fill("#guard-request", "Can Maria Santos register her flat at Kastanienallee 12?");
await page.click("#guard-check button");
await top("#requests-heading");
await page.screenshot({ path: join(OUT, "03-privacy-check.png") });

await page.goto(`${config.sites.buergeramt[TARGET]}/`);
await page.waitForTimeout(2000);
await top("#requirements", 24);
await page.screenshot({ path: join(OUT, "04-office.png") });

await page.goto(`${config.sites.auslaenderbehoerde[TARGET]}/`);
await page.waitForTimeout(2000);
await page.locator(".builders summary").click();
await top(".builders", 24);
await page.screenshot({ path: join(OUT, "05-for-agent-builders.png") });

await browser.close();
console.log(`stills in ${OUT}`);
