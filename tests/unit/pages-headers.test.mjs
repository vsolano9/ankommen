import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHeaders, matches, headersFor } from "../e2e/pages-headers.mjs";

const RULES = parseHeaders(`/*
  Content-Security-Policy: page
  X-Content-Type-Options: nosniff
/bridge/*
  ! Content-Security-Policy
  Content-Security-Policy: bridge
/agent-manifest.json
  Access-Control-Allow-Origin: *
/late/*
  Content-Security-Policy: extra
`);

test("parses rules, detach lines and Pages path patterns", () => {
  assert.equal(RULES.length, 4);
  assert.deepEqual(RULES[1].unset, ["Content-Security-Policy"]);
  assert.ok(matches("/bridge/*", "/bridge/action-bridge.html"));
  assert.ok(!matches("/", "/index.html"));
  assert.ok(matches("/*", "/"));
});

test("every path gets the page policy, including unknown paths Pages answers with index.html", () => {
  for (const path of ["/", "/index.html", "/arrival_desk", "/no/such/page"]) {
    assert.equal(headersFor(RULES, path)["content-security-policy"], "page", path);
  }
  assert.equal(headersFor(RULES, "/agent-manifest.json")["access-control-allow-origin"], "*");
});

test("a later rule detaches the broader policy and sets its own; without a detach both apply", () => {
  assert.deepEqual(headersFor(RULES, "/bridge/action-bridge.html"), { "content-security-policy": "bridge", "x-content-type-options": "nosniff" });
  assert.equal(headersFor(RULES, "/late/x")["content-security-policy"], "page, extra");
});
