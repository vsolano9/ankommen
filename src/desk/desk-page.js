// The arrival desk page: the visitor's situation, their private details (kept on this
// page), the ordered plan and the log of what was sent to which office site.
// The page's own form and the assistant's actions call the same methods.
import { DESK } from "./data/desk.js";
import { Plan } from "./shared/plan.js";
import { PlanView } from "./desk-view.js";
import { EgressGuard } from "./shared/egress-guard.js";
import { GROUPS, ACTIVITIES } from "./shared/requirements.js";
import { Calendar } from "./shared/calendar.js";
import { OFFICE_PAGES } from "./data/links.js";

/**
 * The browser storage key for the visitor's situation and done steps. Private details are
 * never stored.
 */
const STORE_KEY = "ankommen-desk-v1";

/**
 * Today's date as yyyy-mm-dd in the visitor's time zone.
 *
 * :return: The date text.
 */
function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Keeps the situation, the private details and the request log, and renders the plan.
 */
export class DeskPage {
  /**
   * Create the page for the desk data.
   *
   * :param desk: The desk data module's DESK.
   * :param today: A function returning today's date as yyyy-mm-dd.
   */
  constructor(desk, today = localToday) {
    this.desk = desk;
    this.today = today;
    this.situation = { group: "", activity: "", move_in: "", start: "", visa_expiry: "" };
    this.privateDetails = { name: "", address: "" };
    this.requests = [];
    this.done = new Set();
    // Set by site.js: clears the chat after "Clear my details"; returns false while the
    // assistant is still answering.
    this.onReset = null;
  }

  /**
   * Restore the situation and done steps this visitor left in this browser, if any.
   * Storage can be missing or blocked; the page then simply starts empty.
   */
  restore() {
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(STORE_KEY) || "null");
      if (saved && typeof saved === "object") {
        // Done steps first: setSituation saves, and would otherwise store an empty list.
        this.done = new Set((saved.done || []).filter((id) => typeof id === "string"));
        this.setSituation(saved.situation || {});
      }
    } catch {
      // Start empty.
    }
  }

  /**
   * Keep the situation and done steps in this browser only.
   */
  save() {
    try {
      globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify({ situation: this.situation, done: [...this.done] }));
    } catch {
      // Storage is optional.
    }
  }

  /**
   * Mark a step done or not done, as its ticket checkbox does.
   *
   * :param id: The step id.
   * :param done: True when the visitor has finished the step.
   * :return: {ok: true} or {ok: false, reason}.
   */
  markDone(id, done) {
    if (!this.desk.steps.some((step) => step.id === id)) {
      return { ok: false, reason: `Unknown step ${id}.`, field: "step" };
    }
    if (done) {
      this.done.add(id);
    } else {
      this.done.delete(id);
    }
    this.save();
    this.render();
    return { ok: true, step: id, done: Boolean(done) };
  }

  /**
   * Check a request text the way the page checks every request to an office site.
   *
   * :param text: The request text.
   * :return: {ok: true} or {ok: false, matched}.
   */
  checkRequest(text) {
    return EgressGuard.check(text, this.privateFields());
  }

  /**
   * Return the situation the plan uses: categories and dates only.
   *
   * :return: The situation with today's date and whether private details are filled in.
   */
  getSituation() {
    return {
      ...this.situation,
      today: this.today(),
      private_details_on_page: Boolean(this.privateDetails.name || this.privateDetails.address),
    };
  }

  /**
   * Change some situation fields, as the form does. Empty strings clear a date.
   *
   * :param changes: Any of group, activity, move_in, start, visa_expiry.
   * :return: {ok: true, situation} or {ok: false, reason, field}, changing nothing then.
   */
  setSituation(changes) {
    const next = { ...this.situation };
    for (const key of Object.keys(next)) {
      if (changes[key] !== undefined) {
        next[key] = changes[key] === null ? "" : String(changes[key]);
      }
    }
    if (next.group && !GROUPS.includes(next.group)) {
      return { ok: false, reason: `group must be one of ${GROUPS.join(", ")}.`, field: "group" };
    }
    if (next.activity && !ACTIVITIES.includes(next.activity)) {
      return { ok: false, reason: `activity must be one of ${ACTIVITIES.join(", ")}.`, field: "activity" };
    }
    if (next.group && next.group !== "non_eu") {
      next.visa_expiry = "";
    }
    for (const key of ["move_in", "start", "visa_expiry"]) {
      if (next[key] && !Plan.day(next[key])) {
        return { ok: false, reason: `${key} must be a date as yyyy-mm-dd.`, field: key };
      }
    }
    this.situation = next;
    this.save();
    this.render();
    return { ok: true, situation: this.getSituation() };
  }

  /**
   * Build the plan for the current situation.
   *
   * :return: The plan, or {ok: false, reason, field} naming what is missing.
   */
  plan() {
    const plan = Plan.build(this.desk, { ...this.situation, today: this.today() });
    if (!plan.ok) {
      return plan;
    }
    return {
      ...plan,
      steps: plan.steps.map((step) => ({
        ...step,
        done: this.done.has(step.id),
        office_page: step.office && OFFICE_PAGES[step.office] ? OFFICE_PAGES[step.office].url : null,
      })),
    };
  }

  /**
   * The plan's open deadlines as an iCalendar file.
   *
   * :return: The .ics text, or null when no open step has a date yet.
   */
  calendarFile() {
    const plan = this.plan();
    if (!plan.ok) {
      return null;
    }
    const origin = typeof location === "undefined" ? "" : `${location.origin}/`;
    return Calendar.ics(plan.steps, { now: new Date(), origin });
  }

  /**
   * Forget everything this page knows about the visitor: situation, ticked steps, private
   * details, the browser copy and the request log. site.js clears the chat (onReset).
   */
  reset() {
    this.situation = { group: "", activity: "", move_in: "", start: "", visa_expiry: "" };
    this.privateDetails = { name: "", address: "" };
    this.done = new Set();
    this.requests = [];
    try {
      globalThis.localStorage?.removeItem(STORE_KEY);
    } catch {
      // Nothing stored.
    }
    this.render();
    if (typeof document !== "undefined") {
      PlanView.requests(this.requests);
      PlanView.guardResult(null);
      const guardInput = document.querySelector("#guard-request");
      if (guardInput) {
        guardInput.value = "";
      }
    }
    return { ok: true };
  }

  /**
   * Return the private details and today's date, for drafting a letter or form on this page.
   *
   * :return: {name, address, today} with today as yyyy-mm-dd.
   */
  getPrivateDetails() {
    return { ...this.privateDetails, today: this.today() };
  }

  /**
   * The private details as the egress guard checks them.
   *
   * :return: [{label, value, words}].
   */
  privateFields() {
    return [
      { label: "your name", value: this.privateDetails.name, words: true },
      { label: "your address", value: this.privateDetails.address, words: false },
    ];
  }

  /**
   * Add one partner request and its outcome to the log.
   *
   * :param entry: {label, host, request, outcome, why}.
   */
  logRequest(entry) {
    this.requests.push({ ...entry, at: new Date().toISOString() });
    PlanView.requests(this.requests);
  }

  /**
   * Record how an allowed request ended: answered, failed or skipped.
   *
   * :param requestText: The request text the partner received.
   * :param result: {outcome, detail} from CallOutcome.classify.
   * :param host: The office's host, or null to match on the text alone.
   */
  settleRequest(requestText, result, host = null) {
    const entry = [...this.requests].reverse().find((item) => item.outcome === "allowed" && !item.result
      && item.request === requestText && (!host || item.host === host));
    if (entry) {
      entry.result = result;
      PlanView.requests(this.requests);
    }
  }

  /**
   * Render the form values and the plan.
   */
  render() {
    if (typeof document === "undefined") {
      return;
    }
    PlanView.form(this.situation, this.privateDetails);
    PlanView.plan(this.plan(), this.desk);
  }

  /**
   * Wire the forms and render the first view.
   */
  mount() {
    const form = document.querySelector("#situation");
    form?.addEventListener("change", () => {
      const data = new FormData(form);
      const changes = {};
      for (const key of Object.keys(this.situation)) {
        changes[key] = data.get(key) || "";
      }
      const result = this.setSituation(changes);
      PlanView.formError(result.ok ? "" : result.reason);
    });
    const privateForm = document.querySelector("#private");
    privateForm?.addEventListener("input", () => {
      const data = new FormData(privateForm);
      this.privateDetails = { name: String(data.get("name") || ""), address: String(data.get("address") || "") };
    });
    document.querySelector("#plan")?.addEventListener("change", (event) => {
      const box = event.target.closest("input[data-done]");
      if (box) {
        this.markDone(box.dataset.done, box.checked);
      }
    });
    const guardForm = document.querySelector("#guard-check");
    guardForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = String(new FormData(guardForm).get("request") || "");
      PlanView.guardResult(text ? this.checkRequest(text) : null);
    });
    document.querySelector("#reset")?.addEventListener("click", () => {
      this.reset();
      const chatCleared = this.onReset ? this.onReset() : true;
      PlanView.formError(chatCleared ? "" : "Your details are cleared. The assistant is still answering: select Clear my details again when it has finished, to clear the chat as well.");
    });
    document.querySelector("#calendar")?.addEventListener("click", () => {
      PlanView.download(this.calendarFile(), "ankommen-deadlines.ics");
    });
    this.restore();
    this.render();
    PlanView.requests(this.requests);
  }
}

/**
 * The page object that site.js and site-actions.js share.
 */
export const App = { page: new DeskPage(DESK) };

if (typeof document !== "undefined") {
  App.page.mount();
}
