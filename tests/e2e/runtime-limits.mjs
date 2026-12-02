#!/usr/bin/env node
// Shows, on screen, that the browser runtime stops what the spec says it must stop
// (MVP section 6): an invalid network, a partner outside allowed_peers, a request over
// the third-party budget, and a call cycle back to the caller. No key and no real model:
// each scenario serves the local desk with the runtime's deterministic in-browser mock
// model (llm_router "browser://mock"), which calls every tool it is offered once, and
// changes only the published files a scenario needs. Everything else is the real build.
//
//   node tests/e2e/runtime-limits.mjs [--shots <dir>] [--only <scenario id>]
//
// Needs the sites served (npm run serve). Saves one screenshot per scenario and exits 1
// when a check fails.

import { applyPagesHeaders } from "./pages-headers.mjs";
import { waitUntil } from "./wait.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
const shotsIndex = process.argv.indexOf("--shots");
const SHOTS = shotsIndex > 0 ? process.argv[shotsIndex + 1] : join(ROOT, "..", "..", "_local", "ankommen-e2e", "limits");
mkdirSync(SHOTS, { recursive: true });

const DESK = config.sites.desk.local;
const OFFICE = config.sites.buergeramt.local;
const desk = (file) => JSON.parse(readFileSync(join(ROOT, "dist", "desk", file), "utf8"));
const office = (file) => JSON.parse(readFileSync(join(ROOT, "dist", "buergeramt", file), "utf8"));

/**
 * The desk's manifest on the mock model, with no page actions offered to the model, so
 * the mock calls only the network's own tools.
 *
 * :param change: Optional function that edits the manifest copy.
 * :return: The manifest.
 */
function mockManifest(change = () => {}) {
  const manifest = desk("agent-manifest.json");
  manifest.llm_router = { base_url: "browser://mock", mock: true };
  manifest.actions.agentTools = [];
  change(manifest);
  return manifest;
}

/**
 * The desk network with its front agent's tools replaced.
 *
 * :param tools: The front agent's tools.
 * :return: The network.
 */
function deskNetwork(tools) {
  const network = desk("arrival_desk.network.json");
  network.tools[0].tools = tools;
  return network;
}

const partners = desk("arrival_desk.network.json").tools[0].tools.filter((tool) => tool.startsWith("http"));

const SCENARIOS = [
  {
    id: "invalid-network",
    what: "A network that names a tool it does not define is refused before any model call",
    files: {
      [`${DESK}/agent-manifest.json`]: mockManifest(),
      [`${DESK}/arrival_desk.network.json`]: deskNetwork(["letter_writer", "ghost_agent"]),
    },
    sends: false,
    expect: /failed validation/i,
  },
  {
    id: "denied-origin",
    what: "A partner that the desk's manifest does not list in allowed_peers is never contacted",
    files: {
      [`${DESK}/agent-manifest.json`]: mockManifest((manifest) => {
        manifest.allowed_peers = manifest.allowed_peers.filter((origin) => origin !== new URL(OFFICE).origin);
      }),
      [`${DESK}/arrival_desk.network.json`]: deskNetwork([partners[0]]),
    },
    sends: true,
    expect: /not in arrival_desk's allowed_peers/i,
    untouched: new URL(OFFICE).origin,
  },
  {
    id: "over-budget",
    what: "A fifth third-party network in one request is skipped: the runtime allows four",
    files: {
      [`${DESK}/agent-manifest.json`]: mockManifest(),
      [`${DESK}/arrival_desk.network.json`]: deskNetwork([...partners, `${new URL(OFFICE).origin}/registration_desk_copy`]),
    },
    sends: true,
    expect: /per-query limit of 4 third-party calls was reached/i,
  },
  {
    id: "cycle",
    what: "An office network that lists the desk as a tool cannot call back into the request's own chain",
    files: {
      [`${DESK}/agent-manifest.json`]: mockManifest(),
      [`${DESK}/arrival_desk.network.json`]: deskNetwork([partners[0]]),
      [`${OFFICE}/agent-manifest.json`]: (() => {
        const manifest = office("agent-manifest.json");
        manifest.allowed_peers = [...(manifest.allowed_peers || []), new URL(DESK).origin];
        return manifest;
      })(),
      [`${OFFICE}/registration_desk.network.json`]: (() => {
        const network = office("registration_desk.network.json");
        network.tools[0].tools = [...(network.tools[0].tools || []), `${new URL(DESK).origin}/arrival_desk`];
        return network;
      })(),
    },
    sends: true,
    dev: true,
    expect: /COMPOSITION_SKIP/,
    // The log row shows the skip; the exported trace says what was skipped and why.
    check: async (page) => {
      const [download] = await Promise.all([page.waitForEvent("download"), page.click("#ns-export")]);
      const trace = JSON.parse(readFileSync(await download.path(), "utf8"));
      const events = Array.isArray(trace) ? trace : trace.events || [];
      const skip = events.find((event) => event.kind === "composition_skip");
      assert.ok(skip, "the exported trace has a composition_skip event");
      assert.match(String(skip.target), /\/arrival_desk$/, "the skipped call is the desk itself");
      assert.match(String(skip.reason), /already visited in this request/);
    },
  },
];

const onlyIndex = process.argv.indexOf("--only");
const ONLY = onlyIndex > 0 ? process.argv[onlyIndex + 1] : null;
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const failures = [];
for (const scenario of SCENARIOS.filter((item) => !ONLY || item.id === ONLY)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await applyPagesHeaders(context, ROOT, config);
  const contacted = [];
  context.on("request", (request) => contacted.push(request.url()));
  for (const [url, body] of Object.entries(scenario.files)) {
    await context.route(url, (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*", "cache-control": "no-store" },
      body: JSON.stringify(body),
    }));
  }
  const page = await context.newPage();
  try {
    await page.goto(`${DESK}/${scenario.dev ? "?dev=1" : ""}`);
    await waitUntil(page, () => !/Connecting the assistant/.test(document.querySelector("#assistant-status")?.textContent || ""), { timeout: 20000, message: "assistant status never changed" });
    if (scenario.sends) {
      assert.match(await page.locator("#assistant-status").innerText(), /connected/i, `${scenario.id}: the mock model connects`);
      const before = contacted.length;
      await page.fill("#ns-input", "Which documents do I need for my first steps?");
      await page.click("#ns-send");
      const started = Date.now();
      while (Date.now() - started < 60000) {
        const allow = page.locator(".ns-consent .ns-consent-actions button[data-d=\"allow\"]").first();
        if (await allow.count()) {
          await allow.click();
          continue;
        }
        if (await page.locator(".ns-inputbar[data-turn-active=\"false\"]").count() && Date.now() - started > 1500) {
          break;
        }
        await page.waitForTimeout(250);
      }
      if (scenario.untouched) {
        const reached = contacted.slice(before).filter((url) => url.startsWith(scenario.untouched));
        assert.deepEqual(reached, [], `${scenario.id}: no request reached ${scenario.untouched}`);
      }
    }
    await waitUntil(page, (pattern) => new RegExp(pattern, "i").test(document.body.innerText), {
      timeout: 15000, message: `${scenario.id}: expected text never appeared`, arg: scenario.expect.source,
    });
    if (scenario.check) {
      await scenario.check(page);
    }
    // Bring the last place that says it into the middle of the screenshot: the request
    // log ("What left this page") when the page logged it, else the chat or the status.
    await page.evaluate((pattern) => {
      const test = new RegExp(pattern, "i");
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = null;
      let last = null;
      while ((node = walker.nextNode())) {
        if (test.test(node.textContent)) {
          last = node;
        }
      }
      last?.parentElement.scrollIntoView({ block: "center" });
    }, scenario.expect.source);
    await page.waitForTimeout(300);
    const shot = join(SHOTS, `${scenario.id}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    console.log(`ok  ${scenario.id}: ${scenario.what}`);
  } catch (error) {
    failures.push(scenario.id);
    console.log(`FAIL ${scenario.id}: ${error.message}`);
    console.log((await page.evaluate(() => document.body.innerText)).slice(0, 4000));
  } finally {
    await context.unrouteAll({ behavior: "ignoreErrors" });
    await context.close();
  }
}
await browser.close();
if (failures.length) {
  process.exit(1);
}
console.log(`runtime-limits: all scenarios passed; screenshots in ${SHOTS}`);
