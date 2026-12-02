import { test } from "node:test";
import assert from "node:assert/strict";
import { ConsentGuard } from "../../src/shared/consent-guard.js";

const info = (requestText, peerOrigin = "office.example") => ({ kind: "network", peerLabel: "Office", peerOrigin, requestText });

test("a blocked request never shows the card and is logged", async () => {
  const asked = [];
  const log = [];
  const hook = ConsentGuard.wrap(async (i) => { asked.push(i); return "allow"; }, {
    check: (i) => (i.requestText.includes("Ana") ? "contains your name" : null),
    log: (entry) => log.push(entry),
  });
  assert.equal(await hook(info("Can Ana open an account?")), "decline");
  assert.equal(asked.length, 0);
  assert.deepEqual(log.map((e) => [e.outcome, e.why]), [["blocked", "contains your name"]]);
});

test("after Always allow the check still runs on every request to that host", async () => {
  let cards = 0;
  const hook = ConsentGuard.wrap(async () => { cards += 1; return "always"; }, {
    check: (i) => (i.requestText.includes("Ana") ? "private" : null),
  });
  assert.equal(await hook(info("Basiskonto for an EU student")), "allow");
  assert.equal(await hook(info("Anmeldung for an EU student")), "allow");
  assert.equal(cards, 1, "the card shows once per host");
  assert.equal(await hook(info("Can Ana register?")), "decline", "still blocked after Always allow");
  assert.equal(await hook(info("Basiskonto", "other.example")), "allow");
  assert.equal(cards, 2, "another host gets its own card");
});

test("never returns 'always' to the runtime, so the runtime cannot skip the hook", async () => {
  const hook = ConsentGuard.wrap(async () => "always");
  assert.equal(await hook(info("x")), "allow");
  const declined = ConsentGuard.wrap(async () => "decline");
  assert.equal(await declined(info("x")), "decline");
});

test("forget() clears Always allow, so the host shows its card again", async () => {
  let cards = 0;
  const hook = ConsentGuard.wrap(async () => { cards += 1; return "always"; });
  await hook(info("Basiskonto"));
  await hook(info("Anmeldung"));
  assert.equal(cards, 1);
  hook.forget();
  await hook(info("Anmeldung"));
  assert.equal(cards, 2);
});
