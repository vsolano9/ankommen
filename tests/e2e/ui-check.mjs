#!/usr/bin/env node
// Drives the served desk without an AI key: the plan, done marks that survive a reload,
// the privacy check, and that private details never reach browser storage.
//
//   node tests/e2e/ui-check.mjs [--prod]   (local needs node scripts/serve-all.mjs running)

import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TARGET = process.argv.includes("--prod") ? "prod" : "local";
const DESK = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8")).sites.desk[TARGET];

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await (await browser.newContext()).newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto(`${DESK}/`);
assert.equal(await page.locator("#visa-field").isVisible(), false, "visa field hidden until non-EU is chosen");
await page.check("input[name=group][value=non_eu]");
await page.check("input[name=activity][value=student]");
await page.fill("input[name=move_in]", "2027-09-25");
await page.dispatchEvent("#situation", "change");
assert.equal(await page.locator(".plan-step").count(), 6, "six steps for a non-EU student");
const firstStep = await page.locator(".plan-step").first().innerText();
assert.match(firstStep, /broadcasting fee/, "the fee duty starts on the 1st of the move-in month, so it comes first");
assert.match(firstStep, /1 October 2027/);
const registration = await page.locator(".plan-step h3", { hasText: "Register your address" }).locator("xpath=ancestor::li[1]").innerText();
assert.match(registration, /9 October 2027/);

await page.locator(".plan-step").first().locator("input[data-done]").check();
assert.equal(await page.locator(".plan-step.status-done").count(), 1);

await page.locator(".private-box summary").click();
await page.fill("#private input[name=name]", "Ana Souza");
await page.fill("#private input[name=address]", "Lindenstraße 4, 10969 Berlin");
await page.fill("#guard-request", "Can Ana Souza open a Basiskonto?");
await page.click("#guard-check button");
assert.match(await page.locator("#guard-result").innerText(), /stopped on this page: it contains your name/);
await page.fill("#guard-request", "Registration at Lindenstraße 4 for a student");
await page.click("#guard-check button");
assert.match(await page.locator("#guard-result").innerText(), /contains your address/);
await page.fill("#guard-request", "Basiskonto documents for a non-EU student in Berlin");
await page.click("#guard-check button");
assert.match(await page.locator("#guard-result").innerText(), /would go to the office site/);

const stored = await page.evaluate(() => JSON.stringify(localStorage));
assert.doesNotMatch(stored, /Souza|Lindenstra/, "private details are not stored");

await page.reload();
assert.equal(await page.locator(".plan-step").count(), 6, "situation restored after reload");
assert.equal(await page.locator(".plan-step.status-done").count(), 1, "done mark restored after reload");
assert.equal(await page.inputValue("#private input[name=name]"), "", "private details are gone after reload");

await browser.close();
assert.deepEqual(errors, []);
console.log("ui-check: all assertions passed");
