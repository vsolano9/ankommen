// A consent hook for the open agentic web browser runtime (nsdeploy / agentify-website)
// that checks every request before it may leave for another site.
//
// The runtime calls engine.onConsent(info) before it contacts a partner site or a
// third-party MCP server. When the visitor answers "Always allow", the runtime remembers
// the host and never calls onConsent for it again (engine.js, requestConsent). A check
// placed in onConsent would then be skipped for every later request to that host.
// ConsentGuard.wrap keeps "Always allow" in its own memory and returns plain "allow" to
// the runtime, so the check runs on every request while the visitor still sees the card
// only once per host.
//
// Usage, after the runtime has booted:
//   engine.onConsent = ConsentGuard.wrap(engine.onConsent, {
//     check: (info) => EgressGuard.check(info.requestText, privateFields()).ok ? null : "reason",
//     log: (entry) => console.log(entry),
//   });

/**
 * Wraps a runtime consent hook with a request check and a log.
 */
export class ConsentGuard {
  /**
   * Build the wrapped consent hook.
   *
   * :param ask: The hook that shows the card: (info) => Promise<"allow"|"always"|"decline">.
   * :param options: {check(info) => reason|null, log(entry)} (both optional).
   * :return: An async (info) => "allow"|"decline" hook for engine.onConsent. Its
   *   forget() clears the "Always allow" choices, so every host shows its card again.
   */
  static wrap(ask, options = {}) {
    const always = new Set();
    const check = options.check || (() => null);
    const log = options.log || (() => {});
    const guardedConsent = async function guardedConsent(info) {
      const entry = { label: info.peerLabel, host: info.peerOrigin, request: info.requestText, kind: info.kind };
      const reason = check(info);
      if (reason) {
        log({ ...entry, outcome: "blocked", why: reason });
        return "decline";
      }
      if (always.has(info.peerOrigin)) {
        log({ ...entry, outcome: "allowed", why: "always allowed this visit" });
        return "allow";
      }
      const answer = await ask(info);
      if (answer === "always") {
        always.add(info.peerOrigin);
      }
      const outcome = answer === "decline" ? "declined" : "allowed";
      log({ ...entry, outcome, why: "" });
      return outcome === "declined" ? "decline" : "allow";
    };
    guardedConsent.forget = () => always.clear();
    return guardedConsent;
  }
}
