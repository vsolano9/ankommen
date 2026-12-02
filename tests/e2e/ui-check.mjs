#!/usr/bin/env node
// Drives the served desk without an AI key: the plan, done marks that survive a reload,
// the privacy check, and that private details never reach browser storage.
//
//   node tests/e2e/ui-check.mjs [--prod | --desk <deployed desk origin>]
//   (local needs node scripts/serve-all.mjs running; --desk checks a deployed copy, such as
//   the staging alias that scripts/deploy.mjs checks before production)

import { waitUntil } from "./wait.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { applyPagesHeaders } from "./pages-headers.mjs";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const deskIndex = process.argv.indexOf("--desk");
const TARGET = process.argv.includes("--prod") || deskIndex > 0 ? "prod" : "local";
const DESK = deskIndex > 0
  ? process.argv[deskIndex + 1].replace(/\/$/, "")
  : JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8")).sites.desk[TARGET];

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const context = await browser.newContext();
if (TARGET === "local") {
  // Same Content-Security-Policy and headers as production.
  await applyPagesHeaders(context, ROOT, config);
}
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => {
  if (/Content Security Policy|Trusted ?Type/i.test(message.text())) errors.push(message.text());
});
await page.goto(`${DESK}/`);
await waitUntil(page, () => !/Connecting the assistant/.test(document.querySelector("#assistant-status")?.textContent || ""), { timeout: 20000, message: "assistant status never changed" });
assert.doesNotMatch(await page.locator("#assistant-status").innerText(), /could not load/, "the assistant boots under the page's policy");
await waitUntil(page, () => !document.querySelector("#assistant-demo")?.hidden, { timeout: 5000, message: "no demo link for a visitor without a key" });
assert.match(await page.locator("#assistant-demo a").getAttribute("href"), /^https:\/\/youtu\.be\//);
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

const [download] = await Promise.all([page.waitForEvent("download"), page.click("#calendar")]);
const ics = readFileSync(await download.path(), "utf8");
assert.equal(download.suggestedFilename(), "ankommen-deadlines.ics");
assert.match(ics, /BEGIN:VCALENDAR/);
assert.match(ics, /DTSTART;VALUE=DATE:20271009/, "registration deadline in the calendar");
assert.match(await page.locator("#calendar-note").innerText(), /Saved ankommen-deadlines\.ics/);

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

// Provider-error hints: only the runtime's error bubbles get one, never a normal answer.
await waitUntil(page, () => Boolean(document.querySelector("#ns-msgs .ns-msg")), { timeout: 20000, message: "the chat never loaded after reload" });
await page.evaluate(() => {
  const box = document.querySelector("#ns-msgs");
  for (const text of [
    "⚠️ Important: the fee is paid by credit card at the office.",
    "⚠️ LLM HTTP 429: {\"error\":{\"message\":\"Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day\"}}",
  ]) {
    const bubble = document.createElement("div");
    bubble.className = "ns-msg bot";
    bubble.textContent = text;
    box.append(bubble);
  }
});
await waitUntil(page, () => document.querySelectorAll("#ns-msgs .assistant-hint").length > 0, { timeout: 5000, message: "no hint under the provider error" });
const hints = await page.locator("#ns-msgs .assistant-hint").allInnerTexts();
assert.equal(hints.length, 1, "one hint: the answer about a credit card gets none");
assert.match(hints[0], /daily allowance/, "a daily-limit 429 is not called busy or out of credit");
// Tables in answers show as labelled rows in the narrow chat column.
const table = await page.evaluate(async () => {
  const { renderMarkdown } = await import("/runtime/cruse-render.js");
  const bubble = document.createElement("div");
  bubble.className = "ns-msg bot";
  renderMarkdown(bubble, ["| Step | Source |", "| --- | --- |", "| Register your address | BMG § 17 |"].join("\n"));
  document.querySelector("#ns-msgs").append(bubble);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const cell = bubble.querySelector("td");
  return { label: cell?.dataset.label, display: cell ? getComputedStyle(cell).display : "", role: bubble.querySelector("table")?.getAttribute("role") };
});
assert.deepEqual(table, { label: "Step", display: "block", role: "table" }, "chat tables are stacked with labels and keep their table role");
const chatBefore = await page.locator("#ns-msgs > *").count();
assert.ok(chatBefore >= 4, "the chat holds the test messages");

await page.click("#reset");
assert.equal(await page.locator(".plan-step").count(), 0, "Clear my details empties the plan");
assert.equal(await page.locator("#ns-msgs > *").count(), 1, "and starts the chat over");
assert.match(await page.locator("#requests").innerText(), /Nothing has been sent/, "and clears the request log");
assert.equal(await page.evaluate(() => localStorage.getItem("ankommen-desk-v1")), null, "and forgets the browser copy");
assert.match(await page.locator("#board-rows").innerText(), /A01/, "the board shows the example order again");
assert.match(await page.locator("#board-label").innerText(), /Example order/);

await context.unrouteAll({ behavior: "ignoreErrors" });
await browser.close();
assert.deepEqual(errors, []);
console.log("ui-check: all assertions passed");
