import { test } from "node:test";
import assert from "node:assert/strict";
import { Plan } from "../../src/shared/plan.js";

const DESK = {
  checked: "2026-12-02",
  steps: [
    { id: "anmeldung", title_en: "Register", title_de: "Anmeldung", office: "buergeramt", requires: [],
      due: { event: "move_in", days: 14, direction: "after", text_en: "Two weeks", fact: "a1" }, what_en: "w", facts: [] },
    { id: "steuer_id", title_en: "Tax ID", title_de: "Steuer-ID", requires: ["anmeldung"], due: null, what_en: "w", facts: ["s1"] },
    { id: "rundfunk", title_en: "Fee", title_de: "Rundfunkbeitrag", requires: [],
      due: { event: "move_in", months: 1, direction: "after", text_en: "One month", fact: "r8" }, what_en: "w", facts: [] },
    { id: "permit", title_en: "Permit", title_de: "Aufenthaltstitel", requires: ["anmeldung"], applies: { groups: ["non_eu"] },
      due: { event: "visa_expiry", days: 0, direction: "before", text_en: "Before visa ends", fact: "p1" }, what_en: "w", facts: [] },
    { id: "insurance", title_en: "Insurance", title_de: "Krankenversicherung", requires: [],
      due_variants: [{ who: { activities: ["employee"] }, due: { event: "start", days: 14, direction: "after", text_en: "Two weeks from start", fact: "k1" } }],
      due: null, what_en: "w", facts: [] },
  ],
  facts: {
    a1: { source_title: "BMG", source_url: "https://x/a1", quote_de: "q" },
    s1: { source_title: "BZSt", source_url: "https://x/s1", quote_de: "q" },
    r8: { source_title: "RBStV", source_url: "https://x/r8", quote_de: "q" },
    p1: { source_title: "AufenthG", source_url: "https://x/p1", quote_de: "q" },
    k1: { source_title: "SGB V", source_url: "https://x/k1", quote_de: "q" },
  },
};

test("refuses missing categories and bad dates before planning", () => {
  assert.equal(Plan.build(DESK, { activity: "employee", today: "2027-01-10" }).field, "group");
  assert.equal(Plan.build(DESK, { group: "eu", activity: "employee", today: "2027-13-01" }).field, "today");
  assert.equal(Plan.build(DESK, { group: "eu", activity: "employee", move_in: "2027-02-30", today: "2027-01-10" }).field, "move_in");
});

test("non-EU employee: order respects requirements, dates come from the rules", () => {
  const plan = Plan.build(DESK, { group: "non_eu", activity: "employee", move_in: "2027-02-01", start: "2027-02-15", visa_expiry: "2027-04-30", today: "2027-01-20" });
  assert.equal(plan.ok, true);
  const ids = plan.steps.map((s) => s.id);
  assert.ok(ids.indexOf("anmeldung") < ids.indexOf("steuer_id"));
  assert.ok(ids.indexOf("anmeldung") < ids.indexOf("permit"));
  const byId = Object.fromEntries(plan.steps.map((s) => [s.id, s]));
  assert.equal(byId.anmeldung.due, "2027-02-15");
  assert.equal(byId.rundfunk.due, "2027-03-01");
  assert.equal(byId.insurance.due, "2027-03-01");
  assert.equal(byId.permit.due, "2027-04-30");
  assert.equal(byId.steuer_id.due, null);
  assert.deepEqual(byId.anmeldung.sources.map((s) => s.id), ["a1"]);
});

test("EU citizens get no permit step; a missing date is named, not guessed", () => {
  const plan = Plan.build(DESK, { group: "eu", activity: "student", today: "2027-01-20" });
  const ids = plan.steps.map((s) => s.id);
  assert.ok(!ids.includes("permit"));
  const anmeldung = plan.steps.find((s) => s.id === "anmeldung");
  assert.equal(anmeldung.due, null);
  assert.equal(anmeldung.needs_date, "move_in");
  const insurance = plan.steps.find((s) => s.id === "insurance");
  assert.equal(insurance.due_rule, null);
});

test("status marks overdue and due-soon steps", () => {
  const plan = Plan.build(DESK, { group: "eu", activity: "other", move_in: "2027-01-01", today: "2027-01-20" });
  const byId = Object.fromEntries(plan.steps.map((s) => [s.id, s]));
  assert.equal(byId.anmeldung.status, "overdue");
  assert.equal(byId.rundfunk.status, "open");
  const soon = Plan.build(DESK, { group: "eu", activity: "other", move_in: "2027-01-10", today: "2027-01-20" });
  assert.equal(soon.steps.find((s) => s.id === "anmeldung").status, "due_soon");
});

test("one month from the 31st ends on the last day of a shorter month", () => {
  assert.equal(Plan.text(Plan.addMonths(Plan.day("2027-01-31"), 1)), "2027-02-28");
  assert.equal(Plan.text(Plan.addMonths(Plan.day("2028-01-31"), 1)), "2028-02-29");
  assert.equal(Plan.text(Plan.addMonths(Plan.day("2027-12-15"), 1)), "2028-01-15");
});

test("a requirement cycle is reported as a data error", () => {
  const broken = { ...DESK, steps: [
    { id: "a", title_en: "A", requires: ["b"], due: null, facts: [] },
    { id: "b", title_en: "B", requires: ["a"], due: null, facts: [] },
  ] };
  assert.throws(() => Plan.build(broken, { group: "eu", activity: "other", today: "2027-01-01" }), /cycle/);
});

test("review: a prerequisite never shows a later deadline than the step that needs it", () => {
  const desk = { checked: "x", facts: {}, steps: [
    { id: "insurance", title_en: "Insurance", requires: [], due: { event: "move_in", months: 1, direction: "after", text_en: "one month", fact: null }, facts: [] },
    { id: "permit", title_en: "Permit", requires: ["insurance"], due: { event: "visa_expiry", days: 0, direction: "before", text_en: "before visa", fact: null }, facts: [] },
  ] };
  const plan = Plan.build(desk, { group: "non_eu", activity: "self_employed", move_in: "2027-01-01", visa_expiry: "2027-01-20", today: "2027-01-02" });
  const byId = Object.fromEntries(plan.steps.map((s) => [s.id, s]));
  assert.equal(byId.insurance.due, "2027-01-20");
  assert.equal(byId.insurance.own_due, "2027-02-01");
  assert.equal(byId.insurance.needed_for, "Permit");
  assert.deepEqual(plan.steps.map((s) => s.id), ["insurance", "permit"]);
});

test("review: a rule without an event gives guidance but no date, never overdue", () => {
  const desk = { checked: "x", facts: {}, steps: [
    { id: "tax", title_en: "Tax ID", requires: [], due: { text_en: "Give it to your employer", fact: null }, facts: [] },
  ] };
  const plan = Plan.build(desk, { group: "eu", activity: "employee", start: "2026-11-01", today: "2026-12-02" });
  assert.equal(plan.steps[0].due, null);
  assert.equal(plan.steps[0].status, "open");
  assert.equal(plan.steps[0].due_rule, "Give it to your employer");
});

test("review: a duty that starts on the 1st of the month counts its month from that day", () => {
  const desk = { checked: "x", facts: {}, steps: [
    { id: "fee", title_en: "Fee", requires: [], due: { event: "move_in", months: 1, from_month_start: true, direction: "after", text_en: "one month", fact: null }, facts: [] },
  ] };
  const plan = Plan.build(desk, { group: "eu", activity: "other", move_in: "2027-01-31", today: "2027-01-02" });
  assert.equal(plan.steps[0].due, "2027-02-01");
});

test("a step ideally done first sets the order but never pulls the deadline forward", () => {
  const desk = { checked: "2026-12-02", facts: {}, steps: [
    { id: "register", title_en: "Register", requires: [], due: { event: "move_in", days: 14, direction: "after", text_en: "two weeks", fact: null }, facts: [] },
    { id: "insurance", title_en: "Insurance", requires: [], due: null, facts: [] },
    { id: "permit", title_en: "Permit", requires: ["insurance"], ideally_after: ["register"], due: { event: "visa_expiry", days: 0, direction: "before", text_en: "before visa", fact: null }, facts: [] },
  ] };
  const build = (visa) => {
    const plan = Plan.build(desk, { group: "non_eu", activity: "employee", move_in: "2026-12-10", visa_expiry: visa, today: "2026-12-02" });
    assert.ok(plan.ok);
    return { order: plan.steps.map((step) => step.id), byId: Object.fromEntries(plan.steps.map((step) => [step.id, step])) };
  };
  const roomy = build("2027-03-01");
  assert.ok(roomy.order.indexOf("register") < roomy.order.indexOf("permit"), "registration comes first when there is time");
  assert.deepEqual(roomy.byId.permit.ideally_after, ["register"]);

  const tight = build("2026-12-12");
  assert.equal(tight.byId.register.due, "2026-12-24", "registration keeps its own deadline");
  assert.equal(tight.byId.register.needed_for, undefined);
  assert.equal(tight.byId.insurance.due, "2026-12-12", "a required step is pulled to the permit's date");
  assert.deepEqual(tight.byId.permit.ideally_after, [], "the preference is dropped when it would put a later deadline first");
  assert.ok(tight.order.indexOf("permit") < tight.order.indexOf("register"));
});
