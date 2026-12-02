// Checks the published data and the built sites: every situation gets a cited answer,
// every cited source was fetched (HTTP 200) during research, quotes are short, and every
// site's network passes the agentify-website skill's build check.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Requirements, GROUPS, ACTIVITIES } from "../../src/shared/requirements.js";
import { Plan } from "../../src/shared/plan.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const CONFIG = read("config/sites.json");
const DESK = read("data/desk.json");
const OFFICES = Object.fromEntries(readdirSync(join(ROOT, "data", "offices")).map((name) => [name.replace(".json", ""), read(`data/offices/${name}`)]));
const SITUATIONS = GROUPS.flatMap((group) => ACTIVITIES.map((activity) => ({ group, activity })));
// Build every site once before the tests that read dist/, so the suite never depends on
// an earlier local build (CI starts from a clean checkout).
before(() => {
  const run = spawnSync(process.execPath, [join(ROOT, "scripts", "build.mjs"), "--target", "local"], { encoding: "utf8" });
  if (run.status !== 0) {
    throw new Error(`build failed:
${run.stdout}${run.stderr}`);
  }
});

const FETCHED = new Map(readFileSync(join(ROOT, "data", "research", "src-pages", "index.txt"), "utf8")
  .split("\n").filter(Boolean).map((line) => line.split("\t")).map(([file, status, url]) => [url, status]));

test("every office in the config has data, and every step answers every situation with sources", () => {
  for (const [id, site] of Object.entries(CONFIG.sites)) {
    if (site.kind !== "office") continue;
    const office = OFFICES[id];
    assert.ok(office, `data for ${id}`);
    assert.deepEqual(office.steps.map((step) => step.id), site.steps);
    for (const step of office.steps) {
      for (const situation of SITUATIONS) {
        const result = Requirements.forSituation(office, step.id, situation);
        assert.equal(result.ok, true, `${id}/${step.id}/${JSON.stringify(situation)}`);
        assert.ok(result.sources.length > 0, `${id}/${step.id} cites sources`);
        if (result.applies) {
          assert.ok(result.documents.length > 0 || result.notes.length > 0, `${id}/${step.id} lists documents or says what it covers for ${JSON.stringify(situation)}`);
          assert.ok(result.deadline, `${id}/${step.id} has a deadline rule`);
        }
      }
    }
  }
});

test("the residence permit applies to non-EU citizens only", () => {
  const office = OFFICES.auslaenderbehoerde;
  assert.equal(Requirements.forSituation(office, "aufenthaltstitel", { group: "eu", activity: "employee" }).applies, false);
  assert.equal(Requirements.forSituation(office, "aufenthaltstitel", { group: "non_eu", activity: "employee" }).applies, true);
});

test("every cited source was fetched with HTTP 200 during research, over https, with a short quote", () => {
  const all = [DESK, ...Object.values(OFFICES)];
  for (const data of all) {
    for (const [id, fact] of Object.entries(data.facts)) {
      assert.match(fact.source_url, /^https:\/\//, `${id} uses https`);
      assert.equal(FETCHED.get(fact.source_url), "200", `${id} source fetched: ${fact.source_url}`);
      assert.ok(fact.quote_de && fact.quote_de.length <= 400, `${id} has a short German quote`);
    }
  }
});

test("every fact id a step names exists in that site's facts", () => {
  for (const office of Object.values(OFFICES)) {
    for (const step of office.steps) {
      const ids = [step.deadline?.fact, step.cost_fact, step.not_applies_fact, ...step.documents.map((d) => d.fact), ...step.notes.map((n) => n.fact), ...step.facts];
      for (const id of ids.filter(Boolean)) {
        assert.ok(office.facts[id], `${office.office.id}: fact ${id}`);
      }
    }
  }
  for (const step of DESK.steps) {
    const rules = [step.due, ...(step.due_variants || []).map((variant) => variant.due)].filter(Boolean);
    for (const id of [...rules.map((rule) => rule.fact), ...(step.facts || [])]) {
      assert.ok(DESK.facts[id], `desk: fact ${id}`);
    }
  }
});

test("the desk plans every situation, in order, with the permit only for non-EU citizens", () => {
  for (const situation of SITUATIONS) {
    const plan = Plan.build(DESK, { ...situation, move_in: "2027-02-20", start: "2027-03-01", visa_expiry: "2027-05-19", today: "2027-02-10" });
    assert.equal(plan.ok, true);
    const ids = plan.steps.map((step) => step.id);
    assert.equal(ids.includes("aufenthaltstitel"), situation.group === "non_eu");
    assert.ok(ids.indexOf("anmeldung") < ids.indexOf("steuer_id"));
    for (const step of plan.steps) {
      assert.ok(step.sources.length > 0, `${step.id} cites sources`);
      if (step.office) assert.ok(CONFIG.sites[step.office], `${step.id} names a known office`);
    }
  }
});

test("each office's bridge shares only the read, with every site, and it answers", async () => {
  for (const [id, site] of Object.entries(CONFIG.sites)) {
    if (site.kind !== "office") continue;
    const module = join(ROOT, "dist", id, "bridge", "bridge-actions.js");
    assert.ok(existsSync(module), `dist/${id} is built (run npm run build)`);
    const registered = [];
    (await import(pathToFileURL(module).href)).registerActions({ register: (definition) => registered.push(definition) });
    assert.deepEqual(registered.map((action) => [action.name, action.effect, action.availability, action.callerOrigins]), [["get_requirements", "read", "bridge", ["*"]]]);
    const answer = await registered[0].execute({ step: site.steps[0], group: "non_eu", activity: "student" });
    assert.equal(answer.ok, true);
  }
});

test("every built network passes the skill's build check", () => {
  const run = spawnSync(process.execPath, [join(ROOT, "scripts", "build.mjs"), "--target", "local", "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout, /WARNING|ERROR/);
});

test("the desk's arrivals figure links a source fetched with HTTP 200 during research", () => {
  const html = readFileSync(join(ROOT, "src", "desk", "index.html"), "utf8");
  const links = [...html.matchAll(/href="(https:\/\/www\.destatis\.de[^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, 1);
  assert.equal(FETCHED.get(links[0]), "200", links[0]);
});
