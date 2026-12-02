import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Requirements } from "../../src/shared/requirements.js";

const OFFICE = JSON.parse(readFileSync(new URL("../fixtures/data/offices/buergeramt.json", import.meta.url), "utf8"));

test("filters documents and notes to the situation and cites each source once", () => {
  const nonEu = Requirements.forSituation(OFFICE, "anmeldung", { group: "non_eu", activity: "student" });
  assert.equal(nonEu.ok, true);
  assert.deepEqual(nonEu.documents.map((d) => d.en), ["Passport", "Landlord confirmation"]);
  assert.deepEqual(nonEu.notes, ["Students note (fixture)."]);
  assert.deepEqual(nonEu.sources.map((s) => s.id), ["f1", "f2"]);
  const eu = Requirements.forSituation(OFFICE, "anmeldung", { group: "eu", activity: "employee" });
  assert.deepEqual(eu.documents.map((d) => d.en), ["ID card or passport", "Landlord confirmation"]);
  assert.deepEqual(eu.notes, []);
});

test("refuses unknown categories and steps without guessing", () => {
  assert.equal(Requirements.forSituation(OFFICE, "anmeldung", { group: "us", activity: "employee" }).field, "group");
  assert.equal(Requirements.forSituation(OFFICE, "anmeldung", { group: "eu", activity: "tourist" }).field, "activity");
  assert.equal(Requirements.forSituation(OFFICE, "visa", { group: "eu", activity: "employee" }).field, "step");
});
