// Classifies how a partner call ended, from the runtime's trace event for the tool call.
// The partner rules in the network name the same prefixes.

/**
 * Partner call outcomes.
 */
export class CallOutcome {
  /**
   * Classify a finished partner call.
   *
   * :param event: The trace "end" event: {status, error, resultPreview}.
   * :return: {outcome: "answered" | "failed" | "skipped" | "declined", detail}.
   */
  static classify(event) {
    const text = String(event.resultPreview || "").trim();
    if (event.status === "error") {
      return { outcome: "failed", detail: String(event.error || text).slice(0, 160) };
    }
    if (/^The user declined/.test(text)) {
      return { outcome: "declined", detail: "" };
    }
    if (/^Skipped /.test(text)) {
      return { outcome: "skipped", detail: text.slice(0, 160) };
    }
    if (/^Error( from)? /.test(text) || /"text":\s*"(Error from|Skipped)/.test(text)) {
      return { outcome: "failed", detail: text.slice(0, 160) };
    }
    if (!text || /"text":\s*""/.test(text)) {
      return { outcome: "failed", detail: "The office agent gave no answer." };
    }
    return { outcome: "answered", detail: "" };
  }
}
