#!/usr/bin/env node
// Turns the cited research (data/research/part-*.json) into the data each site publishes:
// data/offices/<site>.json and data/desk.json. The research holds the facts and quotes;
// CURATION below decides only who each line applies to and the desk's due-date rules,
// each tied to a researched fact. Run it after changing either; review the diff.
//
//   node scripts/curate.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CURATION } from "./curation.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RESEARCH = join(ROOT, "data", "research");
const FACT_REF = /\s*\((?:facts?|see) ([^)]*)\)/gi;

/**
 * Load every research part that exists.
 *
 * :return: {checked, steps: Map(id -> step), facts: Map(id -> fact), unverified: []}.
 */
function loadResearch() {
  const steps = new Map();
  const facts = new Map();
  const unverified = [];
  const checked = [];
  for (const name of ["part-a.json", "part-b.json", "part-c.json"]) {
    const path = join(RESEARCH, name);
    if (!existsSync(path)) {
      console.warn(`warning: ${name} is missing; its steps are left out`);
      continue;
    }
    const part = JSON.parse(readFileSync(path, "utf8"));
    checked.push(part.checked);
    unverified.push(...(part.unverified || []));
    // Part C holds dated updates and other single facts, not steps.
    const loose = [
      ...(part.updates || []).flatMap((update) => [update.fact, ...(update.supporting_facts || [])]),
      ...(part.arrivals ? [part.arrivals.fact] : []),
    ].filter(Boolean);
    for (const fact of loose) {
      if (facts.has(fact.id)) {
        throw new Error(`Duplicate fact id ${fact.id}`);
      }
      facts.set(fact.id, fact);
    }
    for (const step of part.steps || []) {
      steps.set(step.id, step);
      for (const fact of step.facts) {
        if (facts.has(fact.id)) {
          throw new Error(`Duplicate fact id ${fact.id}`);
        }
        facts.set(fact.id, fact);
      }
    }
  }
  return { checked: checked.sort()[0], steps, facts, unverified };
}

/**
 * Remove "(fact a1, a2)" references from a line and collect their ids.
 *
 * :param text: The researched line.
 * :param into: A Set that receives the fact ids.
 * :return: The line without references.
 */
function stripRefs(text, into) {
  return String(text).replace(FACT_REF, (match, list) => {
    for (const id of list.split(/[,;\s]+/)) {
      const clean = id.replace(/[^a-z0-9]/gi, "");
      if (/^[a-z]+\d+$/i.test(clean)) {
        into.add(clean);
      }
    }
    return "";
  }).trim();
}

/**
 * Build one office step from its research and curation.
 *
 * :param research: The loaded research.
 * :param id: The step id.
 * :param curation: The step's curation entry.
 * :return: {step, factIds}.
 */
function officeStep(research, id, curation) {
  const source = research.steps.get(id);
  if (!source) {
    throw new Error(`No research for step ${id}`);
  }
  const cited = new Set();
  const documents = [];
  const notes = [];
  source.documents.forEach((doc, index) => {
    const rule = curation.documents[index];
    if (rule === undefined) {
      throw new Error(`${id}: document ${index} (${doc.en}) has no curation rule`);
    }
    cited.add(doc.fact);
    const line = { en: stripRefs(doc.en, cited), de: doc.de, fact: doc.fact };
    if (rule.note) {
      notes.push({ en: rule.note, who: rule.who || null, fact: doc.fact });
    } else if (rule !== "drop") {
      documents.push({ ...line, who: rule.who || null });
    }
  });
  for (const note of curation.notes || []) {
    cited.add(note.fact);
    notes.push(note);
  }
  const deadline = source.deadline ? {
    text_en: stripRefs(source.deadline.text_en, cited),
    basis: source.deadline.basis,
    fact: source.deadline.fact,
  } : null;
  if (deadline) {
    cited.add(deadline.fact);
  }
  for (const variant of curation.deadline_variants || []) {
    cited.add(variant.fact);
  }
  for (const id of curation.extra_facts || []) {
    cited.add(id);
  }
  for (const item of curation.glance || []) {
    cited.add(item.fact);
  }
  const step = {
    id,
    title_en: source.title_en,
    title_de: source.title_de,
    applies: curation.applies || null,
    not_applies_en: curation.not_applies_en,
    not_applies_fact: curation.not_applies_fact,
    summary_en: curation.summary_en,
    deadline,
    deadline_variants: curation.deadline_variants || [],
    glance: curation.glance || [],
    documents,
    notes,
    cost_en: stripRefs(source.cost_en, cited),
    cost_fact: curation.cost_fact,
    how_en: source.how_en.map((line) => stripRefs(line, cited)),
    // The research's city block (its key names the city, e.g. "berlin").
    city: {
      how_en: (source[CURATION.city.key]?.how_en || []).map((line) => stripRefs(line, cited)),
      links: source[CURATION.city.key]?.links || [],
    },
    facts: [],
  };
  if (curation.not_applies_fact) {
    cited.add(curation.not_applies_fact);
  }
  step.facts = [...cited].filter((factId) => research.facts.has(factId));
  return { step, factIds: step.facts };
}

/**
 * Pick the facts a site cites, in a map keyed by id.
 *
 * :param research: The loaded research.
 * :param ids: The fact ids.
 * :return: {id: fact}.
 */
function factMap(research, ids) {
  const out = {};
  for (const id of [...new Set(ids)].sort()) {
    const fact = research.facts.get(id);
    if (!fact) {
      throw new Error(`Unknown fact ${id}`);
    }
    out[id] = fact;
  }
  return out;
}

const research = loadResearch();
mkdirSync(join(ROOT, "data", "offices"), { recursive: true });
for (const [siteId, office] of Object.entries(CURATION.offices)) {
  const steps = [];
  const ids = [];
  for (const [stepId, curation] of Object.entries(office.steps)) {
    const built = officeStep(research, stepId, curation);
    steps.push(built.step);
    ids.push(...built.factIds);
  }
  const data = { checked: research.checked, office: { ...office.meta, city: CURATION.city.name }, steps, facts: factMap(research, ids) };
  writeFileSync(join(ROOT, "data", "offices", `${siteId}.json`), `${JSON.stringify(data, null, 2)}\n`);
  console.log(`data/offices/${siteId}.json: ${steps.length} step(s), ${Object.keys(data.facts).length} facts`);
}

const deskIds = [];
const deskSteps = CURATION.desk.steps.filter((step) => research.steps.has(step.source || step.id)).map((step) => {
  const source = research.steps.get(step.source || step.id);
  const rules = [step.due, ...(step.due_variants || []).map((variant) => variant.due)].filter(Boolean);
  for (const rule of rules) {
    deskIds.push(rule.fact);
  }
  deskIds.push(...(step.facts || []));
  const { source: unused, ...rest } = step;
  return { title_en: source.title_en, title_de: source.title_de, ...rest };
});
const desk = { checked: research.checked, steps: deskSteps, facts: factMap(research, deskIds), unverified: research.unverified };
writeFileSync(join(ROOT, "data", "desk.json"), `${JSON.stringify(desk, null, 2)}\n`);
console.log(`data/desk.json: ${deskSteps.length} steps, ${Object.keys(desk.facts).length} facts`);
