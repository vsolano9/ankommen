// Orders a newcomer's first administrative steps and works out their due dates.
// Pure and deterministic: the desk page, its site action and the tests share it, so the
// model never computes a deadline itself. Inputs are categories and dates only.

import { Requirements } from "./requirements.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The dates a plan can count from, as the visitor's form names them.
 */
export const EVENTS = ["move_in", "start", "visa_expiry"];

/**
 * Builds the ordered plan from the desk's step graph.
 */
export class Plan {
  /**
   * Parse a yyyy-mm-dd date as a UTC day, or return null.
   *
   * :param text: The date text.
   * :return: The day as a Date at 00:00 UTC, or null when it is empty or invalid.
   */
  static day(text) {
    if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return null;
    }
    const date = new Date(`${text}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text ? null : date;
  }

  /**
   * Format a UTC day as yyyy-mm-dd.
   *
   * :param date: The Date.
   * :return: The date text.
   */
  static text(date) {
    return date.toISOString().slice(0, 10);
  }

  /**
   * Check the visitor's situation for planning.
   *
   * :param input: {group, activity, move_in?, start?, visa_expiry?, today}.
   * :return: {ok: true, situation} or {ok: false, reason, field}.
   */
  static checkInput(input) {
    const base = Requirements.checkSituation(input);
    if (!base.ok) {
      return base;
    }
    const today = Plan.day(input.today);
    if (!today) {
      return { ok: false, reason: "today must be a date as yyyy-mm-dd.", field: "today" };
    }
    const dates = {};
    for (const event of EVENTS) {
      const value = input[event];
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const date = Plan.day(value);
      if (!date) {
        return { ok: false, reason: `${event} must be a date as yyyy-mm-dd.`, field: event };
      }
      dates[event] = date;
    }
    return { ok: true, situation: { ...base.situation, today, dates } };
  }

  /**
   * Work out one step's due date from its rule and the visitor's dates.
   *
   * :param due: The step's due rule: {event, days, direction: "after"|"before"} or null.
   * :param dates: The visitor's parsed dates by event.
   * :return: {date, missing} where date is a Date or null, and missing names an unknown
   *   event date the rule needs.
   */
  static dueDate(due, dates) {
    if (!due || !due.event) {
      // A rule with no event is guidance without a date, such as "give it to your employer".
      return { date: null, missing: null };
    }
    let from = dates[due.event];
    if (!from) {
      return { date: null, missing: due.event };
    }
    if (due.from_month_start) {
      // Duties that start on the first day of the month of the event, such as the
      // broadcasting fee, count from that first day.
      from = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
    }
    const sign = due.direction === "before" ? -1 : 1;
    if (due.months) {
      return { date: Plan.addMonths(from, sign * due.months), missing: null };
    }
    return { date: new Date(from.getTime() + sign * (due.days || 0) * DAY_MS), missing: null };
  }

  /**
   * Add calendar months, as a legal "one month" counts: the same day number in the later
   * month, or that month's last day when it is shorter (BGB § 188(2) and (3)).
   *
   * :param date: The start day (UTC).
   * :param months: Whole months to add; negative goes back.
   * :return: The resulting day (UTC).
   */
  static addMonths(date, months) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + months;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
  }

  /**
   * Build the ordered plan for a situation.
   *
   * Steps that do not apply are left out. Each remaining step comes after the steps it
   * requires; among steps that are free to start, the earliest due date comes first.
   *
   * :param desk: The desk data (see data/README.md), with steps and facts.
   * :param input: {group, activity, move_in?, start?, visa_expiry?, today}.
   * :return: {ok: true, steps: [...], checked} or {ok: false, reason, field}.
   */
  static build(desk, input) {
    const checked = Plan.checkInput(input);
    if (!checked.ok) {
      return checked;
    }
    const who = checked.situation;
    const active = desk.steps.filter((step) => Requirements.appliesTo(step.applies, who));
    const activeIds = new Set(active.map((step) => step.id));
    const entries = active.map((step) => Plan.entry(desk, step, who, activeIds));
    Plan.pullDeadlinesForward(entries, who.today);
    Plan.keepFittingPreferences(entries);
    return { ok: true, steps: Plan.order(entries), checked: desk.checked };
  }

  /**
   * Describe one applicable step for the plan.
   *
   * :param desk: The desk data.
   * :param step: The step.
   * :param who: The checked situation with today and dates.
   * :param activeIds: The ids of the steps in this plan.
   * :return: The plan entry.
   */
  static entry(desk, step, who, activeIds) {
    const rule = Plan.ruleFor(step, who);
    const { date, missing } = Plan.dueDate(rule, who.dates);
    const after = (step.requires || []).filter((id) => activeIds.has(id));
    const ideallyAfter = (step.ideally_after || []).filter((id) => activeIds.has(id));
    const status = Plan.status(date, who.today);
    return {
      id: step.id,
      title: step.title_en,
      title_de: step.title_de,
      office: step.office || null,
      after,
      ideally_after: ideallyAfter,
      due: date ? Plan.text(date) : null,
      due_rule: rule ? rule.text_en : null,
      needs_date: missing,
      status,
      what: step.what_en,
      sources: Requirements.sources(desk, [rule && rule.fact, ...(step.facts || [])]),
    };
  }

  /**
   * Give each step at most the due date of the steps that need it. A prerequisite whose
   * own date is later (or that has none) gets the dependent's date, with a note saying
   * why, so the plan never asks for something after the step that needs it.
   *
   * :param entries: The plan entries, changed in place.
   * :param today: Today as a UTC day, for the status.
   */
  static pullDeadlinesForward(entries, today) {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    let changed = true;
    while (changed) {
      changed = false;
      for (const entry of entries) {
        if (!entry.due) {
          continue;
        }
        for (const id of entry.after) {
          const before = byId.get(id);
          if (before && (!before.due || before.due > entry.due)) {
            before.own_due = before.own_due === undefined ? before.due : before.own_due;
            before.due = entry.due;
            before.needed_for = entry.title;
            before.status = Plan.status(Plan.day(before.due), today);
            changed = true;
          }
        }
      }
    }
  }

  /**
   * Drop an "ideally after" preference whose step is due later than the step that prefers
   * it: a preference orders the plan only when it does not put a later deadline first.
   *
   * :param entries: The plan entries, changed in place.
   */
  static keepFittingPreferences(entries) {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    for (const entry of entries) {
      entry.ideally_after = (entry.ideally_after || []).filter((id) => {
        const before = byId.get(id);
        return !(before && before.due && entry.due && before.due > entry.due);
      });
    }
  }

  /**
   * Classify a due date against today.
   *
   * :param date: The due day or null.
   * :param today: Today.
   * :return: "overdue", "due_soon" or "open".
   */
  static status(date, today) {
    if (!date) {
      return "open";
    }
    const daysLeft = Math.round((date.getTime() - today.getTime()) / DAY_MS);
    return daysLeft < 0 ? "overdue" : daysLeft <= 7 ? "due_soon" : "open";
  }

  /**
   * Pick the due rule that fits the situation: the first variant whose audience matches,
   * else the step's default rule.
   *
   * :param step: The step with an optional due rule and due_variants.
   * :param who: The checked situation.
   * :return: The due rule or null.
   */
  static ruleFor(step, who) {
    for (const variant of step.due_variants || []) {
      if (Requirements.appliesTo(variant.who, who)) {
        return variant.due;
      }
    }
    return step.due || null;
  }

  /**
   * Order entries so each comes after what it requires and what it is ideally done after,
   * earliest due date first.
   *
   * :param entries: The plan entries.
   * :return: The ordered entries.
   * :raises Error: When the steps require each other in a cycle (a data error).
   */
  static order(entries) {
    const done = new Set();
    const out = [];
    let pending = entries.slice();
    while (pending.length) {
      const ready = pending.filter((entry) => [...entry.after, ...(entry.ideally_after || [])].every((id) => done.has(id)));
      if (!ready.length) {
        throw new Error(`Step order has a cycle among: ${pending.map((entry) => entry.id).join(", ")}`);
      }
      ready.sort(Plan.byDue);
      const next = ready[0];
      out.push(next);
      done.add(next.id);
      pending = pending.filter((entry) => entry !== next);
    }
    return out;
  }

  /**
   * Compare two entries by due date; entries without one go last, then by id.
   *
   * :param a: An entry.
   * :param b: Another entry.
   * :return: A sort comparison number.
   */
  static byDue(a, b) {
    if (a.due && b.due && a.due !== b.due) {
      return a.due < b.due ? -1 : 1;
    }
    if (a.due && !b.due) {
      return -1;
    }
    if (!a.due && b.due) {
      return 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }
}
