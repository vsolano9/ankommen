// Checks a request before it may leave for another site.
// The desk's assistant can read the visitor's private details (to draft a letter), so a
// model mistake could copy them into a request to an office site. This check runs in
// the page, outside the model, before the consent card: a request that contains any
// private value, an email address, a phone number or an IBAN is stopped and never sent.

/**
 * Patterns that are personal whatever the visitor typed.
 */
const PATTERNS = [
  { label: "an email address", re: /[^\s@]+@[^\s@]+\.[a-z]{2,}/i },
  { label: "an IBAN", re: /\b[a-z]{2}\d{2}(?:\s?[a-z0-9]){11,30}\b/i },
  { label: "a phone number", re: /(?:\+|\b00)\d[\d\s/-]{6,}\d|\b0\d{2,4}(?:[\s/-]?\d{2,}){2,}\b/ },
];

/**
 * Letters that Unicode decomposition does not reduce to a Latin base letter.
 */
const EXTRA_FOLDS = { "ø": "o", "æ": "ae", "œ": "oe", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ı": "i", "ß": "ss" };

/**
 * Endings that say what kind of street it is, so "Musterstraße" also matches "Musterstr.".
 */
const STREET_SUFFIX = /(strasse|str|weg|allee|platz|ring|damm|gasse|ufer|chaussee)$/;

/**
 * The shortest private word that counts as a match, so "Li" does not block "Liability".
 */
const MIN_WORD = 3;

export class EgressGuard {
  /**
   * Fold text for comparison: lower case, no accents, single spaces.
   *
   * :param text: Any text.
   * :return: The folded text.
   */
  static fold(text) {
    return String(text || "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[øæœłđðþıß]/g, (letter) => EXTRA_FOLDS[letter])
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Check one outgoing request.
   *
   * :param requestText: The text the request would send.
   * :param privateFields: [{label, value, words}] of what the visitor marked private.
   *   With words true (a name), any single word of the value also matches; otherwise
   *   (an address) only the whole value or its first line does, so a request may still
   *   name the city.
   * :return: {ok: true} or {ok: false, matched: [labels]}.
   */
  static check(requestText, privateFields) {
    const request = EgressGuard.fold(requestText);
    const padded = ` ${EgressGuard.words(request).join(" ")} `;
    const matched = [];
    for (const field of privateFields || []) {
      if (EgressGuard.containsValue(request, padded, field)) {
        matched.push(field.label);
      }
    }
    for (const pattern of PATTERNS) {
      if (pattern.re.test(String(requestText || ""))) {
        matched.push(pattern.label);
      }
    }
    return matched.length ? { ok: false, matched } : { ok: true };
  }

  /**
   * Split folded text into words of letters and digits in any script.
   *
   * :param folded: Folded text.
   * :return: The words.
   */
  static words(folded) {
    return folded.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }

  /**
   * The street line of an address: up to the first comma or line break, or up to a
   * five-digit postcode when there is none.
   *
   * :param value: The address as typed.
   * :return: The folded street line.
   */
  static streetLine(value) {
    const first = String(value || "").split(/[,\n]/)[0];
    return EgressGuard.fold(first.split(/\b\d{5}\b/)[0]);
  }

  /**
   * Tell whether the request holds a private value, whole or any of its words.
   *
   * :param request: The folded request.
   * :param padded: The folded request as space-separated words with a space at each end.
   * :param field: {value, words} of one private field.
   * :return: True on a match.
   */
  static containsValue(request, padded, field) {
    const folded = EgressGuard.fold(field.value);
    if (folded.length < MIN_WORD) {
      return false;
    }
    if (request.includes(folded)) {
      return true;
    }
    if (field.words) {
      const words = EgressGuard.words(folded).filter((word) => word.length >= MIN_WORD);
      return words.some((word) => padded.includes(` ${word} `));
    }
    const street = EgressGuard.streetLine(field.value);
    if (street.length >= MIN_WORD && request.includes(street)) {
      return true;
    }
    // The street name on its own, or abbreviated: "Musterstraße" also matches "Musterstr.".
    const names = EgressGuard.words(street).filter((word) => word.length >= 5 && !/^\d+$/.test(word));
    return names.some((name) => {
      const stem = name.replace(STREET_SUFFIX, "");
      if (padded.includes(` ${name} `)) {
        return true;
      }
      return stem.length >= 4 && stem !== name && new RegExp(` ${stem}(strasse|str) `, "u").test(padded);
    });
  }
}
