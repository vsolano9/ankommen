#!/usr/bin/env node
// Renders the title and end cards (1920x1080 PNG) in the site's own look.
//
//   node video/cards.mjs --out <dir>

import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const outIndex = process.argv.indexOf("--out");
const OUT = outIndex > 0 ? process.argv[outIndex + 1] : ".";
mkdirSync(OUT, { recursive: true });

const STYLE = `
  body { margin: 0; width: 1920px; height: 1080px; background: #f4f3ef; color: #17202a;
         font-family: "Segoe UI", Helvetica, Arial, sans-serif; display: flex; align-items: center; }
  .wrap { padding: 0 180px; }
  .chip { display: inline-block; font: 700 34px/1 Consolas, monospace; background: #f2c300; color: #2a2300;
          padding: 14px 22px; border-radius: 6px; }
  h1 { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; font-size: 104px;
       line-height: 1.05; margin: 40px 0 28px; max-width: 18ch; letter-spacing: -0.01em; }
  p { font-size: 38px; line-height: 1.4; margin: 0 0 16px; max-width: 58ch; }
  .small { font-size: 34px; color: #55606b; border-left: 4px solid #d6d3ca; padding-left: 20px; margin-top: 44px; }
  .ticket { font: 700 44px Consolas, monospace; }
  .url { font: 600 44px Consolas, monospace; color: #14532d; }
`;

const CARDS = {
  title: `<div class="wrap">
    <span class="chip">Ankommen</span>
    <h1>Your first weeks in Germany, in the right order</h1>
    <p>An open agentic website: an arrival desk and four office sites that agents can call.</p>
    <p class="small">Real session on the live site with a real AI model; waits shortened. Narration: AI voice clone of Victor Solano (ElevenLabs), made from his own recordings.</p>
  </div>`,
  end: `<div class="wrap">
    <span class="chip">Ankommen</span>
    <h1 style="font-size:84px;max-width:none;white-space:nowrap">Try it, call it, reuse it</h1>
    <p class="url">ankommen-desk.pages.dev</p>
    <p class="url">github.com/vsolano9/ankommen</p>
    <p class="small">Built by Victor Solano with AI coding agents (Claude Code). Narration: AI voice clone (ElevenLabs). Unofficial guide quoting official sources; not legal advice. Not affiliated with any German authority, insurer or bank.</p>
  </div>`,
};

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, body] of Object.entries(CARDS)) {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body>${body}</body></html>`);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
}
await browser.close();
console.log("cards written");
