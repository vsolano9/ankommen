#!/usr/bin/env node
// Renders the link-preview image (1200x630 PNG) for each site into assets/og/<site>.png,
// in the sites' own look. build.mjs copies it to dist/<site>/og.png.
//
//   node scripts/og.mjs

import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "assets", "og");
mkdirSync(OUT, { recursive: true });
const config = JSON.parse(readFileSync(join(ROOT, "config", "sites.json"), "utf8"));
// Fonts inline as data URLs: a page set with setContent cannot load file:// fonts.
const font = (file) => `data:font/woff2;base64,${readFileSync(join(ROOT, "src", "shared", "fonts", file)).toString("base64")}`;

const STYLE = `
  @font-face { font-family: "Source Serif 4"; src: url("${font("source-serif-4-var.woff2")}"); font-weight: 200 900; }
  @font-face { font-family: "IBM Plex Sans"; src: url("${font("ibm-plex-sans-var.woff2")}"); font-weight: 100 700; }
  @font-face { font-family: "IBM Plex Mono"; src: url("${font("ibm-plex-mono-700.woff2")}"); font-weight: 700; }
  body { margin: 0; width: 1200px; height: 630px; background: #f4f3ef; color: #17202a; font-family: "IBM Plex Sans", sans-serif; display: grid; grid-template-columns: 1.25fr 1fr; align-items: center; gap: 48px; padding: 0 72px; box-sizing: border-box; border-top: 14px solid var(--brand); }
  .chip { display: inline-block; font: 700 26px/1 "IBM Plex Mono", monospace; background: #f2c300; color: #2a2300; padding: 10px 16px; border-radius: 5px; }
  h1 { font: 700 60px/1.05 "Source Serif 4", serif; margin: 28px 0 20px; letter-spacing: -0.01em; }
  p { font-size: 25px; line-height: 1.4; margin: 0; color: #2f3a45; }
  .board { background: #17202a; border-radius: 8px; padding: 22px 24px; font-family: "IBM Plex Mono", monospace; }
  .row { display: grid; grid-template-columns: 74px 28px 1fr; align-items: center; padding: 11px 12px; border-radius: 5px; background: #1f2b37; margin-bottom: 8px; font-size: 23px; }
  .row:last-child { margin-bottom: 0; }
  .num { color: #f2c300; font-weight: 700; }
  .arrow { color: #8b96a1; }
  .dest { color: #f7f5ee; font-family: "IBM Plex Sans", sans-serif; font-weight: 600; }
  .called { background: #f2c300; }
  .called .num, .called .arrow, .called .dest { color: #2a2300; }
`;

const ROWS = [["A01", "Anmeldung"], ["A02", "Krankenkasse"], ["A03", "Steuer-ID"], ["A04", "Aufenthaltstitel"]];

/**
 * The card for one site.
 *
 * :param id: The site id.
 * :param site: Its config entry.
 * :return: {title, text, brand, called}.
 */
function card(id, site) {
  if (site.kind === "desk") {
    return { title: "Your first weeks in Germany, in the right order", text: "Your steps with your deadlines, and each office's agent site asked for you. Free, unofficial, cited.", brand: "#14532d", called: 0 };
  }
  const office = JSON.parse(readFileSync(join(ROOT, "data", "offices", `${id}.json`), "utf8")).office;
  const called = { buergeramt: 0, krankenkasse: 1, auslaenderbehoerde: 3 }[id] ?? -1;
  return { title: office.name_en, text: office.lede_en, brand: office.primary, called };
}

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [id, site] of Object.entries(config.sites)) {
  const { title, text, brand, called } = card(id, site);
  const rows = (id === "bank" ? [...ROWS.slice(0, 3), ["A04", "Bankkonto"]] : ROWS)
    .map(([num, dest], index) => `<div class="row${index === (id === "bank" ? 3 : called) ? " called" : ""}"><span class="num">${num}</span><span class="arrow">→</span><span class="dest">${dest}</span></div>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--brand:${brand}}${STYLE}</style></head>
    <body><div><span class="chip">Ankommen</span><h1>${title}</h1><p>${text}</p></div><div class="board">${rows}</div></body></html>`;
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, `${id}.png`) });
}
// The Devpost thumbnail: the desk card at 3:2.
await page.setViewportSize({ width: 1200, height: 800 });
{
  const { title, text, brand } = card("desk", config.sites.desk);
  const rows = ROWS.map(([num, dest], index) => `<div class="row${index === 0 ? " called" : ""}"><span class="num">${num}</span><span class="arrow">→</span><span class="dest">${dest}</span></div>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--brand:${brand}}${STYLE} body { height: 800px; }</style></head>
    <body><div><span class="chip">Ankommen</span><h1>${title}</h1><p>${text}</p></div><div class="board">${rows}</div></body></html>`;
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(join(ROOT, "docs", "submission"), { recursive: true });
  await page.screenshot({ path: join(ROOT, "docs", "submission", "thumbnail.png") });
}
await browser.close();
console.log(`wrote ${Object.keys(config.sites).length} images to assets/og/ and docs/submission/thumbnail.png`);
