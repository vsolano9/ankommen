#!/usr/bin/env node
// Captures the served sites at desktop and phone width, with a filled-in desk, and
// reports horizontal overflow and console errors. No AI key is used.
//
//   node tests/e2e/screens.mjs [--out <dir>] [--target local|prod]

import { chromium } from "playwright-core";
import { applyPagesHeaders } from "./pages-headers.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const outIndex = process.argv.indexOf("--out");
const OUT = outIndex > 0 ? process.argv[outIndex + 1] : join(ROOT, "..", "..", "_local", "ankommen-e2e", "screens");
const targetIndex = process.argv.indexOf("--target");
const TARGET = targetIndex > 0 ? process.argv[targetIndex + 1] : "local";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const problems = [];
for (const [label, viewport] of [["desktop", { width: 1366, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: "en-GB", timezoneId: "Europe/Berlin" });
  if (TARGET === "local") {
    await applyPagesHeaders(context, ROOT, config);
  }
  for (const [id, site] of Object.entries(config.sites)) {
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`${label} ${id}: ${error}`));
    page.on("console", (message) => {
      if (/Content Security Policy|Trusted ?Type/i.test(message.text())) problems.push(`${label} ${id}: ${message.text().slice(0, 200)}`);
    });
    await page.goto(`${site[TARGET]}/`);
    await page.waitForTimeout(1500);
    const status = await page.locator("#assistant-status").innerText();
    if (/could not load/.test(status)) {
      problems.push(`${label} ${id}: assistant could not load`);
    }
    if (id === "desk") {
      await page.check("input[name=group][value=non_eu]");
      await page.check("input[name=activity][value=employee]");
      await page.fill("input[name=move_in]", "2027-02-20");
      await page.fill("input[name=start]", "2027-03-01");
      await page.dispatchEvent("#situation", "change");
      await page.fill("input[name=visa_expiry]", "2027-05-19");
      await page.dispatchEvent("#situation", "change");
      await page.waitForTimeout(300);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) {
      problems.push(`${label} ${id}: horizontal overflow ${overflow}px`);
    }
    await page.screenshot({ path: join(OUT, `${id}-${label}.png`), fullPage: true });
    await page.screenshot({ path: join(OUT, `${id}-${label}-fold.png`) });
    await page.close();
  }
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
}
await browser.close();
console.log(JSON.stringify({ out: OUT, problems }, null, 2));
process.exit(problems.length ? 1 : 0);
