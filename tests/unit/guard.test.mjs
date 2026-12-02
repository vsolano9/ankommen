import { test } from "node:test";
import assert from "node:assert/strict";
import { EgressGuard } from "../../src/shared/egress-guard.js";

const FIELDS = [
  { label: "your name", value: "María José Núñez", words: true },
  { label: "your address", value: "Kastanienallee 12, 10435 Berlin", words: false },
];

test("a clean request passes", () => {
  assert.deepEqual(EgressGuard.check("Anmeldung documents for a non-EU employee in Berlin", FIELDS), { ok: true });
});

test("a name word, with or without accents, is stopped", () => {
  assert.equal(EgressGuard.check("Documents for Maria Nunez, EU student", FIELDS).ok, false);
  assert.deepEqual(EgressGuard.check("Is a bank account needed for nunez?", FIELDS).matched, ["your name"]);
});

test("the street line is stopped but the city alone is not", () => {
  assert.deepEqual(EgressGuard.check("Registration at kastanienallee 12 please", FIELDS).matched, ["your address"]);
  assert.equal(EgressGuard.check("Bank account for an EU student in Berlin", FIELDS).ok, true);
});

test("emails, phone numbers and IBANs are stopped even when not typed in the box", () => {
  assert.ok(EgressGuard.check("contact me at someone@example.org", []).matched.includes("an email address"));
  assert.ok(EgressGuard.check("call +49 151 23456789", []).matched.includes("a phone number"));
  assert.ok(EgressGuard.check("my IBAN DE89 3704 0044 0532 0130 00", []).matched.includes("an IBAN"));
});

test("short or empty private values never block everything", () => {
  assert.equal(EgressGuard.check("Health insurance for a student", [{ label: "your name", value: "Li", words: true }]).ok, true);
  assert.equal(EgressGuard.check("Health insurance for a student", [{ label: "your address", value: "", words: false }]).ok, true);
});

test("dates in a request are not mistaken for phone numbers", () => {
  assert.equal(EgressGuard.check("Permit for a non-EU employee whose visa ends 2027-04-30", []).ok, true);
});

test("review cases: non-Latin names, extra letters, addresses without commas, abbreviations, spaced phones, lowercase IBANs", () => {
  assert.equal(EgressGuard.check("Account for Иван please", [{ label: "your name", value: "Иван Петров", words: true }]).ok, false);
  assert.equal(EgressGuard.check("Account for Oyvind Odegard", [{ label: "your name", value: "Øyvind Ødegård", words: true }]).ok, false);
  const noComma = [{ label: "your address", value: "Musterstraße 12 10115 Berlin", words: false }];
  assert.equal(EgressGuard.check("Registration at Musterstraße 12", noComma).ok, false);
  assert.equal(EgressGuard.check("Registration for a student in Berlin", noComma).ok, true);
  const comma = [{ label: "your address", value: "Musterstraße 12, 10115 Berlin", words: false }];
  assert.equal(EgressGuard.check("Is Musterstr. 12 in Mitte?", comma).ok, false);
  assert.equal(EgressGuard.check("Anything near musterstrasse?", comma).ok, false);
  assert.ok(EgressGuard.check("call 0176 1234 5678", []).matched.includes("a phone number"));
  assert.ok(EgressGuard.check("iban de89370400440532013000", []).matched.includes("an IBAN"));
  assert.equal(EgressGuard.check("Anmeldung documents for a non-EU employee in Berlin within 14 days", []).ok, true);
});
