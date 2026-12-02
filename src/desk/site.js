// Mounts the arrival desk assistant, with the egress guard and the request log.
// The page works without it.
import { AssistantMount } from "./shared/assistant-mount.js";
import { EgressGuard } from "./shared/egress-guard.js";
import { App } from "./desk-page.js";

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
    GREETING: "Tell me about your move to Germany in your own words and language: where you come from, whether you will work, study or be self-employed, and your dates. I will fill in the form, put your steps in order with their deadlines, and ask each office's site what you need to bring. Requests to the office sites carry only your situation category, and this page stops any that contain your private-box details.",
    guard,
    onRequest: (entry) => App.page.logRequest(entry),
  });
}
