import { test } from "node:test";
import assert from "node:assert/strict";
import { Calendar } from "../../src/shared/calendar.js";
import { CallOutcome } from "../../src/shared/call-outcome.js";

const STEPS = [
  { id: "anmeldung", title: "Register your address", title_de: "Anmeldung einer Wohnung", due: "2027-02-15", due_rule: "Within two weeks; fines possible, up to EUR 1,000.", office_page: "https://ankommen-registration.pages.dev/" },
  { id: "steuer_id", title: "Receive your tax ID", title_de: "Steuer-ID", due: null },
  { id: "rundfunkbeitrag", title: "Register for the broadcasting fee", title_de: "Rundfunkbeitrag", due: "2027-03-01", done: true },
];

test("one all-day event per open dated step, with a reminder", () => {
  const ics = Calendar.ics(STEPS, { now: new Date("2026-12-02T10:00:00Z"), origin: "https://ankommen-desk.pages.dev/" });
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.match(ics, /DTSTART;VALUE=DATE:20270215\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20270216\r\n/);
  assert.match(ics, /TRIGGER:-P3D/);
  assert.match(ics, /DTSTAMP:20261202T100000Z/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(ics), "every line ends with CRLF");
});

test("text is escaped and long lines are folded at 75 octets without splitting characters", () => {
  const ics = Calendar.ics(STEPS, { now: new Date("2026-12-02T10:00:00Z"), origin: "x" });
  for (const line of ics.split("\r\n")) {
    assert.ok(new TextEncoder().encode(line).length <= 75, `line too long: ${line}`);
  }
  const unfolded = ics.replace(/\r\n /g, "");
  assert.match(unfolded, /SUMMARY:Deadline: Register your address \(Anmeldung einer Wohnung\)/);
  assert.match(unfolded, /fines possible\\, up to EUR 1\\,000\./, "commas are escaped");
  const folded = Calendar.fold("ü".repeat(60));
  assert.equal(folded.replace(/\r\n /g, ""), "ü".repeat(60), "folding never splits a character");
});

test("no dated open steps gives no file", () => {
  assert.equal(Calendar.ics([STEPS[1]], { now: new Date(), origin: "x" }), null);
});

test("partner call outcomes follow the runtime's result prefixes", () => {
  assert.equal(CallOutcome.classify({ resultPreview: '{"cruse":1,"text":"Bring your passport"}' }).outcome, "answered");
  assert.equal(CallOutcome.classify({ status: "error", error: "Failed to fetch" }).outcome, "failed");
  assert.equal(CallOutcome.classify({ resultPreview: "Skipped Ankommen bank guide: over the limit" }).outcome, "skipped");
  assert.equal(CallOutcome.classify({ resultPreview: "The user declined to contact x" }).outcome, "declined");
  assert.equal(CallOutcome.classify({ resultPreview: "Error from tool 'bank_desk': Failed to fetch" }).outcome, "failed");
  assert.equal(CallOutcome.classify({ resultPreview: '{"cruse":1,"text":""}' }).outcome, "failed");
});
