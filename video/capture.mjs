#!/usr/bin/env node
// Records the live production desk for the demo video: one real session in headless
// Chrome with a real model, captured with the Chrome DevTools screencast (JPEG frames
// with timestamps) and marks at each story beat. assemble.py cuts the beats from it.
//
//   node video/capture.mjs --out <dir>
//
// Needs DEEPSEEK_API_KEY in the environment; it goes only into the desk tab's
// sessionStorage, as in tests/e2e/live-run.mjs, and is never written to disk.

import { waitUntil } from "../tests/e2e/wait.mjs";
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const DESK = config.sites.desk.prod;
const OFFICE = config.sites.buergeramt.prod;
const outIndex = process.argv.indexOf("--out");
const OUT = outIndex > 0 ? process.argv[outIndex + 1] : join(ROOT, "..", "..", "_local", "ankommen-video", "capture");
const FRAMES = join(OUT, "frames");
mkdirSync(FRAMES, { recursive: true });

const key = process.env.DEEPSEEK_API_KEY;
if (!key) throw new Error("DEEPSEEK_API_KEY is not set");

const marks = {};
const frames = [];
const mark = (name) => { marks[name] = Date.now() / 1000; console.log("mark", name); };
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--lang=de-DE"] });
// A 1920x1080 view with the page zoomed 1.25x: the layout of a 1536-wide window, with
// text sharp at 1080p (the screencast ignores deviceScaleFactor).
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "en-GB", timezoneId: "Europe/Berlin" });
await context.addInitScript(() => {
  document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.zoom = "1.25"; });
});
await context.addInitScript(({ desk, key }) => {
  if (location.origin === desk) {
    sessionStorage.setItem("nsweb-byok-tab-key", key);
    sessionStorage.setItem("nsweb-byok-router", "https://api.deepseek.com");
    sessionStorage.setItem("nsweb-byok-model", "deepseek-flash");
  }
}, { desk: DESK, key });
const page = await context.newPage();

/**
 * Start the screencast on the page's current target.
 */
async function startScreencast() {
  const session = await context.newCDPSession(page);
  session.on("Page.screencastFrame", async (frame) => {
    const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(FRAMES, file), Buffer.from(frame.data, "base64"));
    frames.push({ file, t: frame.metadata.timestamp });
    await session.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  return session;
}

/**
 * Scroll the page smoothly to a vertical position.
 *
 * :param y: The target scrollY, or a function evaluated in the page that returns it.
 * :param ms: Duration of the scroll.
 */
async function scrollToY(y, ms = 1400) {
  await page.evaluate(async ({ y, ms }) => {
    const target = Math.max(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
    const start = window.scrollY;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        window.scrollTo(0, start + (target - start) * ease);
        if (p < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }, { y, ms });
}

/**
 * The scrollY that places an element: its top near the top ("top"), its middle in the
 * middle ("center"), or its bottom near the bottom of the view ("bottom").
 *
 * :param selector: The element.
 * :param where: "top", "center" or "bottom".
 * :param margin: Pixels of margin for "top" and "bottom".
 * :return: The scrollY.
 */
async function yFor(selector, where = "top", margin = 16) {
  return page.evaluate(({ selector, where, margin }) => {
    const el = typeof selector === "string" ? document.querySelector(selector) : null;
    const rect = el.getBoundingClientRect();
    const y = window.scrollY;
    if (where === "center") return rect.top + y - (window.innerHeight - rect.height) / 2;
    if (where === "bottom") return rect.bottom + y - window.innerHeight + margin;
    return rect.top + y - margin;
  }, { selector, where, margin });
}

/**
 * Scroll smoothly so an element's top sits near the top of the view.
 *
 * :param selector: The element.
 * :param offset: Pixels to leave above it.
 * :param ms: Duration of the scroll.
 */
async function scrollTo(selector, offset = 16, ms = 1400) {
  await scrollToY(await yFor(selector, "top", offset), ms);
}

/**
 * Focus the chat input without scrolling the page, then type a message.
 *
 * :param text: The message.
 * :param delay: Milliseconds per key.
 */
async function typeInChat(text, delay) {
  await page.evaluate(() => document.querySelector("#ns-input").focus({ preventScroll: true }));
  await page.keyboard.type(text, { delay });
}

/**
 * Wait for the running chat turn to finish. Each consent card is scrolled into the middle
 * of the view, left on screen, then allowed, so the approval is visible.
 *
 * :param onCard: Called once when the first card appears.
 */
async function finishTurn(onCard) {
  await page.waitForSelector("[data-turn-active=\"true\"]", { timeout: 15000 }).catch(() => {});
  let seen = false;
  const started = Date.now();
  while (Date.now() - started < 240000) {
    const card = page.locator(".ns-consent .ns-consent-actions button[data-d=\"allow\"]").first();
    if (await card.count()) {
      if (!seen && onCard) onCard();
      seen = true;
      const y = await page.evaluate(() => {
        const cards = document.querySelectorAll("#ns-msgs .ns-consent");
        const last = cards[cards.length - 1];
        const box = document.querySelector("#ns-msgs");
        box.scrollTop = box.scrollHeight;
        const rect = last.getBoundingClientRect();
        return rect.top + window.scrollY - (window.innerHeight - rect.height) / 2;
      });
      await scrollToY(y, 700);
      await page.waitForTimeout(2600);
      await card.click();
      await page.waitForTimeout(1400);
      continue;
    }
    if (!marks.form_filled && await page.locator("#situation input[name=group]:checked").count()) mark("form_filled");
    if (!(await page.locator("[data-turn-active=\"true\"]").count())) return;
    await page.waitForTimeout(250);
  }
  throw new Error("turn did not finish");
}

await page.goto(`${DESK}/`);
await waitUntil(page, () => /connected/i.test(document.querySelector("#assistant-status")?.textContent || ""), { timeout: 30000, message: "assistant did not connect" });
await page.waitForTimeout(800);
let cast = await startScreencast();
await page.waitForTimeout(600);
mark("hero");
await page.waitForTimeout(2500);
// A slow move from the hero and its queue board down to the desk.
await scrollToY(await yFor("#ns-input", "bottom", 28), 7000);
await page.waitForTimeout(600);
mark("app");

mark("typing");
await typeInChat("I'm a nurse from the Philippines. I move into my flat in Berlin on 1 February 2027 and start at the hospital on 15 February. My visa ends 30 April. What do I do first, and what do I bring?", 28);
await page.waitForTimeout(500);
mark("sent");
await page.click("#ns-send");
await finishTurn(() => mark("card"));
mark("answered");
await page.waitForTimeout(2500);
await scrollTo("#plan-heading", 12, 1600);
await page.waitForTimeout(2200);
await page.click("#calendar");
await page.waitForTimeout(2200);
await scrollTo("#requests-heading", 12, 1400);
await page.waitForTimeout(3800);
mark("outbox_end");

mark("private");
await scrollToY(await yFor(".private-box", "center"), 1200);
await page.click(".private-box summary");
await page.waitForTimeout(300);
await scrollToY(await yFor(".private-box", "center"), 500);
await page.type("#private input[name=name]", "Maria Santos", { delay: 45 });
await page.type("#private input[name=address]", "Kastanienallee 12, 10435 Berlin", { delay: 30 });
await page.waitForTimeout(500);
await scrollToY(await yFor("#guard-check", "center"), 1400);
await page.type("#guard-request", "Can Maria Santos register her flat?", { delay: 35 });
await page.click("#guard-check button");
await page.waitForTimeout(3000);
mark("guard_end");

mark("letter");
await scrollToY(await yFor("#ns-input", "bottom", 28), 1400);
await typeInChat("Write a short email in German to my landlord asking for the Wohnungsgeberbestätigung.", 26);
await page.click("#ns-send");
await finishTurn();
// The turn can report done a moment before the letter renders: wait for the letter itself.
await waitUntil(page, () => /Sehr geehrte|Betreff/.test(document.querySelector("#ns-msgs")?.innerText || ""), { timeout: 90000, message: "the letter never appeared" });
await page.evaluate(() => {
  const box = document.querySelector("#ns-msgs");
  const hit = [...box.querySelectorAll("*")].reverse().find((el) => /^(Betreff|Sehr geehrte)/.test((el.innerText || "").trim()) && el.children.length < 4);
  if (hit) box.scrollTop = hit.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12;
});
await scrollToY(await yFor("#ns-msgs", "center"), 600);
await page.waitForTimeout(4500);
mark("letter_end");

await cast.send("Page.stopScreencast").catch(() => {});
await page.goto(`${OFFICE}/`);
await page.waitForTimeout(1200);
cast = await startScreencast();
await page.waitForTimeout(400);
mark("office");
await page.waitForTimeout(2000);
await scrollTo("#requirements", 12, 1800);
await page.waitForTimeout(2500);
// The office page has no key, so the runtime opens its setup panel; close it as a visitor
// would, so the builders box is not pushed to the bottom edge.
if (await page.locator(".ns-settings[open] > summary").count()) {
  await page.click(".ns-settings[open] > summary");
}
await scrollToY(await yFor(".builders", "top", 24), 1600);
await page.click(".builders summary");
await page.waitForTimeout(3800);
mark("office_end");
await cast.send("Page.stopScreencast").catch(() => {});
await page.waitForTimeout(300);
await browser.close();

writeFileSync(join(OUT, "capture.json"), JSON.stringify({ marks, frames, viewport: "1920x1080, zoom 1.25" }, null, 2));
console.log(`frames ${frames.length}, marks ${Object.keys(marks).join(", ")}`);
