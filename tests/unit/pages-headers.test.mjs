import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHeaders, matches, headersFor } from "../e2e/pages-headers.mjs";

const RULES = parseHeaders(`/agent-manifest.json
  Access-Control-Allow-Origin: *
/
  Content-Security-Policy: page
/bridge/*
  Content-Security-Policy: bridge
/*
  X-Content-Type-Options: nosniff
`);

test("parses rules and matches Pages path patterns", () => {
  assert.equal(RULES.length, 4);
  assert.ok(matches("/bridge/*", "/bridge/action-bridge.html"));
  assert.ok(!matches("/", "/index.html"));
  assert.ok(matches("/*", "/"));
});

test("combines every matching rule; the bridge gets its own policy, not the page's", () => {
  assert.deepEqual(headersFor(RULES, "/"), { "content-security-policy": "page", "x-content-type-options": "nosniff" });
  assert.deepEqual(headersFor(RULES, "/bridge/action-bridge.html"), { "content-security-policy": "bridge", "x-content-type-options": "nosniff" });
  assert.equal(headersFor(RULES, "/agent-manifest.json")["access-control-allow-origin"], "*");
});
