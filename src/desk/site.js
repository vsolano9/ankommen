// Mounts the arrival desk assistant, with the egress guard and the request log.
// The page works without it.
import { AssistantMount } from "./shared/assistant-mount.js";
import { EgressGuard } from "./shared/egress-guard.js";
import { App } from "./desk-page.js";
import { CallOutcome } from "./shared/call-outcome.js";
import { OFFICE_PAGES } from "./data/links.js";

/**
 * Stop a request to another site when it holds private details.
 *
 * :param info: The consent info, with requestText.
 * :return: The reason it was stopped, or null to go on.
 */
function guard(info) {
  const result = EgressGuard.check(info.requestText, App.page.privateFields());
  if (result.ok) {
    return null;
  }
  return `Stopped before sending: the request contained ${result.matched.join(" and ")}. Nothing reached ${info.peerOrigin}.`;
}

if (typeof window !== "undefined") {
  await AssistantMount.start({
    GREETING: "Tell me about your move to Germany in your own words and language: where you come from, whether you will work, study or be self-employed, and your dates. I will fill in the form, put your steps in order with their deadlines, and ask each office's site what you need to bring. I ask the office sites only about your situation category, and this page stops any request that contains your private-box details.",
    guard,
    onRequest: (entry) => App.page.logRequest(entry),
  });
  // "Clear my details" also clears the chat and what the model has seen.
  App.page.onReset = () => AssistantMount.forgetChat();
  // Record how each allowed partner call ended, from the runtime's trace of the tool call.
  AssistantMount.engine?.trace?.addEventListener("event", (event) => {
    const detail = event.detail;
    if (detail.phase === "end" && detail.kind === "tool" && detail.toolKind === "remote network" && detail.args?.request) {
      // The tool is named after the office's network; the log names the office's host.
      const office = Object.values(OFFICE_PAGES).find((page) => page.network === detail.tool);
      App.page.settleRequest(detail.args.request, CallOutcome.classify(detail), office ? new URL(office.url).host : null);
    }
  });
}
