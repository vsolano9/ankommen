// Builds an iCalendar (.ics) file of a plan's deadlines, so a visitor can keep them in their
// own calendar. Pure: the desk's button and the tests call it. RFC 5545: CRLF line ends,
// lines folded at 75 octets, text values escaped.

const ENCODER = new TextEncoder();

/**
 * iCalendar helpers.
 */
export class Calendar {
  /**
   * Escape a text value (RFC 5545 section 3.3.11).
   *
   * :param text: Any text.
   * :return: The escaped text.
   */
  static escape(text) {
    return String(text ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/([,;])/g, "\\$1");
  }

  /**
   * Fold one content line at 75 octets, never splitting a UTF-8 character.
   *
   * :param line: The unfolded line.
   * :return: The folded line, CRLF-separated.
   */
  static fold(line) {
    const parts = [];
    let current = "";
    let size = 0;
    for (const char of line) {
      const length = ENCODER.encode(char).length;
      const limit = parts.length ? 74 : 75; // continuation lines start with a space
      if (size + length > limit) {
        parts.push(current);
        current = "";
        size = 0;
      }
      current += char;
      size += length;
    }
    parts.push(current);
    return parts.join("\r\n ");
  }

  /**
   * Format a yyyy-mm-dd date as an iCalendar DATE.
   *
   * :param text: The date.
   * :return: yyyymmdd.
   */
  static date(text) {
    return text.replace(/-/g, "");
  }

  /**
   * Build the calendar: one all-day event per open step with a due date, with a reminder
   * three days before.
   *
   * :param steps: Plan entries (id, title, title_de, due, due_rule, done, office_page).
   * :param options: {now: Date, origin: the desk's address}.
   * :return: The .ics text, or null when no step has a due date.
   */
  static ics(steps, options) {
    const dated = steps.filter((step) => step.due && !step.done);
    if (!dated.length) {
      return null;
    }
    const stamp = options.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Ankommen//Arrival desk//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];
    for (const step of dated) {
      const day = Calendar.date(step.due);
      const next = Calendar.date(new Date(Date.parse(`${step.due}T00:00:00Z`) + 86400000).toISOString().slice(0, 10));
      const details = [
        step.due_rule,
        step.office_page ? `Details: ${step.office_page}` : "",
        `Unofficial guide: check with the office. ${options.origin}`,
      ].filter(Boolean).join("\n");
      lines.push(
        "BEGIN:VEVENT",
        `UID:${step.id}-${day}@ankommen`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`,
        `DTEND;VALUE=DATE:${next}`,
        `SUMMARY:${Calendar.escape(`Deadline: ${step.title} (${step.title_de})`)}`,
        `DESCRIPTION:${Calendar.escape(details)}`,
        "TRANSP:TRANSPARENT",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER:-P3D",
        `DESCRIPTION:${Calendar.escape(`In 3 days: ${step.title}`)}`,
        "END:VALARM",
        "END:VEVENT",
      );
    }
    lines.push("END:VCALENDAR");
    return `${lines.map(Calendar.fold).join("\r\n")}\r\n`;
  }
}
