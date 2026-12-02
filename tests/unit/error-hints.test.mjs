import { test } from "node:test";
import assert from "node:assert/strict";
import { ErrorHints } from "../../src/shared/error-hints.js";

test("normal answers never get a hint, even when they mention credit, quotas or errors", () => {
  for (const text of [
    "The fee is paid by credit card or EC card at the immigration office.",
    "⚠️ Important: the fee is paid by credit card.",
    "There is no quota for Blue Card holders. Forbidden items: none.",
    "⚠️ Your API key is ready. Select Save and start before sending a request.",
    "",
  ]) {
    assert.equal(ErrorHints.kindOf(text), null, text);
  }
});

test("provider errors are classified by status first, then by the provider's message", () => {
  const cases = [
    ["⚠️ LLM HTTP 402: {\"error\":{\"message\":\"Insufficient Balance\"}}", "credit"],
    ["⚠️ LLM HTTP 429: {\"error\":{\"message\":\"Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day\",\"code\":429}}", "allowance"],
    ["⚠️ LLM HTTP 429: {\"error\":{\"message\":\"You exceeded your current quota\",\"type\":\"insufficient_quota\"}}", "allowance"],
    ["⚠️ LLM HTTP 429: {\"error\":{\"message\":\"Provider returned error\",\"metadata\":{\"raw\":\"google/gemma-4-31b-it:free is temporarily rate-limited upstream\"}}}", "busy"],
    ["⚠️ LLM HTTP 400: {\"error\":{\"message\":\"insufficient credits for this request\"}}", "credit"],
    ["⚠️ LLM HTTP 401: {\"error\":{\"message\":\"No auth credentials found\"}}", "key"],
    ["⚠️ LLM HTTP 403: {\"error\":{\"message\":\"Forbidden\"}}", "refused"],
    ["⚠️ LLM HTTP 503: upstream unavailable", "provider"],
    ["⚠️ LLM HTTP 400: {\"error\":{\"message\":\"bad request\"}}", null],
    ["⚠️ Failed to fetch", "network"],
    ["⚠ NetworkError when attempting to fetch resource.", "network"],
  ];
  for (const [text, kind] of cases) {
    assert.equal(ErrorHints.kindOf(text), kind, text);
  }
  assert.match(ErrorHints.hintFor(cases[0][0]), /no credit left/);
  assert.equal(ErrorHints.hintFor("Hello"), null);
});
