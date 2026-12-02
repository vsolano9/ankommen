// Plain-language hints for the AI provider errors visitors meet most. The runtime shows a
// failed model call as a chat bubble that starts with "⚠️ " and the error message
// ("LLM HTTP <status>: <body>" from runtime/llm.js, or the browser's network error). Only
// those bubbles get a hint: an answer that merely mentions a credit card or a quota does not.

const MARKER = /^\s*⚠️?\s*/u;

/**
 * Hints by kind.
 */
export const HINTS = {
  credit: "The AI provider says the account has no credit left for this model. Choose a free model or another provider in ⚙ AI model settings.",
  allowance: "The free or daily allowance for this model is used up. Try again later, or choose another provider or model in ⚙ AI model settings.",
  busy: "This model is busy right now (too many requests). Wait a minute and send your message again, or choose another provider or model in ⚙ AI model settings.",
  key: "The AI provider did not accept the key. Check or replace it in ⚙ AI model settings.",
  refused: "The AI provider refused the request. Check the key and the model in ⚙ AI model settings.",
  provider: "The AI provider had an error. Send your message again in a moment, or choose another provider in ⚙ AI model settings.",
  network: "Your browser could not reach the AI provider. Check the connection, or choose another provider in ⚙ AI model settings.",
};

/**
 * Classifies a chat bubble's text as one provider error, or none.
 */
export class ErrorHints {
  /**
   * The kind of provider error a bubble shows.
   *
   * :param text: The bubble's text.
   * :return: A key of HINTS, or null when the bubble is not a provider error.
   */
  static kindOf(text) {
    const value = String(text || "");
    if (!/^\s*⚠/u.test(value)) {
      return null;
    }
    const message = value.replace(MARKER, "");
    if (/^(Failed to fetch|NetworkError|Load failed)/i.test(message)) {
      return "network";
    }
    const http = /^LLM HTTP (\d{3})\b:?\s*([\s\S]*)$/.exec(message);
    if (!http) {
      return null;
    }
    const status = Number(http[1]);
    const body = http[2];
    // Order matters: a daily-limit 429 from OpenRouter also says "Add 10 credits".
    if (status === 402) {
      return "credit";
    }
    if (/per[-_ ]day|daily|quota/i.test(body)) {
      return "allowance";
    }
    if (/insufficient[-_ ]?(balance|credits?|funds)/i.test(body)) {
      return "credit";
    }
    if (status === 429) {
      return "busy";
    }
    if (status === 401) {
      return "key";
    }
    if (status === 403) {
      return "refused";
    }
    if (status >= 500) {
      return "provider";
    }
    return null;
  }

  /**
   * The hint for a bubble, if it shows a provider error.
   *
   * :param text: The bubble's text.
   * :return: The hint text, or null.
   */
  static hintFor(text) {
    const kind = ErrorHints.kindOf(text);
    return kind ? HINTS[kind] : null;
  }
}
