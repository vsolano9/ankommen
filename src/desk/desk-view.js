// Renders the desk page's form values, plan and request log as plain DOM.
import { FactsView } from "./shared/facts-view.js";
import { OFFICE_PAGES } from "./data/links.js";

const STATUS_TEXT = {
  overdue: "Overdue",
  due_soon: "Due within 7 days",
  open: "To do",
};

const OUTCOME_TEXT = {
  allowed: "Allowed",
  declined: "You declined",
  blocked: "Blocked on this page",
};

const RESULT_TEXT = {
  answered: "Answered",
  failed: "No answer",
  skipped: "Skipped",
  declined: "Not sent",
};

/**
 * View helpers for the desk page.
 */
export class PlanView {
  /**
   * Put the situation and private details into the forms.
   *
   * :param situation: The situation fields.
   * :param privateDetails: {name, address}.
   */
  static form(situation, privateDetails) {
    const form = document.querySelector("#situation");
    if (!form) {
      return;
    }
    for (const input of form.querySelectorAll("input")) {
      if (input.type === "radio") {
        input.checked = input.value === situation[input.name];
      } else if (input.name in situation) {
        input.value = situation[input.name];
      }
    }
    const visa = form.querySelector("#visa-field");
    if (visa) {
      visa.hidden = situation.group !== "non_eu";
    }
    const privateForm = document.querySelector("#private");
    if (privateForm) {
      for (const [name, value] of Object.entries(privateDetails)) {
        const field = privateForm.elements.namedItem(name);
        if (field && field.value !== value) {
          field.value = value;
        }
      }
    }
  }

  /**
   * Show or clear the form's error line.
   *
   * :param message: The error, or "".
   */
  static formError(message) {
    const line = document.querySelector("#situation-error");
    if (line) {
      line.textContent = message;
    }
  }

  /**
   * Render the plan, or what is missing for one.
   *
   * :param plan: Plan.build's result.
   * :param desk: The desk data, for its checked date.
   */
  static plan(plan, desk) {
    PlanView.board(plan);
    const root = document.querySelector("#plan");
    if (!root) {
      return;
    }
    root.replaceChildren();
    if (!plan.ok) {
      root.append(FactsView.el("p", "plan-empty", "Choose your citizenship and main activity above to see your steps."));
      return;
    }
    const list = FactsView.el("ol", "plan-list");
    const titles = Object.fromEntries(plan.steps.map((step) => [step.id, step.title]));
    for (const step of plan.steps) {
      list.append(PlanView.step(step, titles));
    }
    root.append(list);
    root.append(FactsView.el("p", "checked", `Rules checked ${desk.checked}. Dates are counted from what you entered.`));
  }

  /**
   * Show the visitor's first open steps on the hero's queue board, or the example order
   * until there is a plan. The board is decoration (aria-hidden); the plan list is the
   * accessible version.
   *
   * :param plan: Plan.build's result.
   */
  static board(plan) {
    const rows = document.querySelector("#board-rows");
    const label = document.querySelector("#board-label");
    if (!rows || !label) {
      return;
    }
    if (!PlanView.exampleRows) {
      // Keep the page's example order, to show again when there is no plan.
      PlanView.exampleRows = [...rows.children].map((row) => row.cloneNode(true));
    }
    if (!plan.ok) {
      rows.replaceChildren(...PlanView.exampleRows.map((row) => row.cloneNode(true)));
      label.textContent = "Example order";
      return;
    }
    const open = plan.steps.map((step, index) => ({ step, number: `A${String(index + 1).padStart(2, "0")}` }))
      .filter((entry) => !entry.step.done)
      .slice(0, 4);
    rows.replaceChildren();
    open.forEach((entry, index) => {
      const row = FactsView.el("li", index === 0 ? "called" : "");
      const dest = FactsView.el("span", "dest", PlanView.shortName(entry.step));
      dest.lang = "de";
      row.append(FactsView.el("span", "num", entry.number), FactsView.el("span", "arrow", "→"), dest);
      rows.append(row);
    });
    if (!open.length) {
      rows.append(FactsView.el("li", "called", "Alles erledigt. All done."));
    }
    label.textContent = "Your queue";
  }

  /**
   * A short German name for a step, for the queue board.
   *
   * :param step: A plan entry.
   * :return: The name.
   */
  static shortName(step) {
    return {
      anmeldung: "Anmeldung",
      steuer_id: "Steuer-ID",
      rundfunkbeitrag: "Rundfunkbeitrag",
      krankenversicherung: "Krankenkasse",
      bankkonto: "Bankkonto",
      aufenthaltstitel: "Aufenthaltstitel",
      aufenthaltserlaubnis_schweiz: "Aufenthaltserl. Schweiz",
    }[step.id] || step.title_de || step.title;
  }

  /**
   * Render one plan step.
   *
   * :param step: A plan entry.
   * :param titles: Step titles by id, for the steps that come first.
   * :return: A list item.
   */
  static step(step, titles) {
    const item = FactsView.el("li", `plan-step status-${step.done ? "done" : step.status}`);
    const head = FactsView.el("div", "plan-head");
    const title = FactsView.el("h3", "", step.title);
    title.append(" ", FactsView.de(step.title_de));
    const mark = FactsView.el("label", "done-mark");
    const box = FactsView.el("input");
    box.type = "checkbox";
    box.checked = Boolean(step.done);
    box.dataset.done = step.id;
    box.setAttribute("aria-label", `Mark “${step.title}” done`);
    mark.append(box, " Mark done");
    head.append(title, FactsView.el("span", "badge", step.done ? "Done" : STATUS_TEXT[step.status]), mark);
    item.append(head);
    if (step.due) {
      const due = FactsView.el("p", "due");
      if (step.needed_for) {
        const own = step.own_due ? `its own deadline is ${PlanView.date(step.own_due)}` : "it has no fixed date of its own";
        due.append(FactsView.el("strong", "", `By ${PlanView.date(step.due)}`), ` · needed before “${step.needed_for}” (${own}).`);
        if (step.due_rule) {
          due.append(` ${step.due_rule}`);
        }
      } else {
        due.append(FactsView.el("strong", "", `By ${PlanView.date(step.due)}`), ` · ${step.due_rule}`);
      }
      item.append(due);
    } else if (step.needs_date) {
      item.append(FactsView.el("p", "due", `${step.due_rule} Add your ${PlanView.eventName(step.needs_date)} date to see the day.`));
    } else if (step.due_rule) {
      item.append(FactsView.el("p", "due", step.due_rule));
    }
    const names = (ids) => ids.map((id) => (titles[id] || id).toLowerCase()).join("; ");
    const order = [];
    if (step.after.length) {
      order.push(`After: ${names(step.after)}`);
    }
    if (step.ideally_after?.length) {
      order.push(`${order.length ? "ideally" : "Ideally"} after: ${names(step.ideally_after)}`);
    }
    if (order.length) {
      item.append(FactsView.el("p", "after", order.join("; ")));
    }
    item.append(FactsView.el("p", "what", step.what));
    if (step.office && OFFICE_PAGES[step.office]) {
      const office = FactsView.el("p", "office");
      office.append("Documents and costs: ", FactsView.link(OFFICE_PAGES[step.office].url, OFFICE_PAGES[step.office].name));
      item.append(office);
    }
    item.append(FactsView.sources(step.sources));
    return item;
  }

  /**
   * Render the request log.
   *
   * :param requests: [{label, host, request, outcome, why, at}].
   */
  static requests(requests) {
    const root = document.querySelector("#requests");
    if (!root) {
      return;
    }
    root.replaceChildren();
    if (!requests.length) {
      root.append(FactsView.el("p", "plan-empty", "Nothing has been sent to another site yet."));
      return;
    }
    const list = FactsView.el("ol", "request-list");
    for (const entry of requests) {
      const item = FactsView.el("li", `request outcome-${entry.outcome}`);
      const head = FactsView.el("p", "request-head");
      head.append(FactsView.el("strong", "", OUTCOME_TEXT[entry.outcome] || entry.outcome));
      if (entry.result) {
        head.append(" ", FactsView.el("strong", `result result-${entry.result.outcome}`, RESULT_TEXT[entry.result.outcome] || entry.result.outcome));
      } else if (entry.outcome === "allowed") {
        head.append(" ", FactsView.el("span", "result-pending", "waiting for the office agent…"));
      }
      head.append(` · ${entry.label} (${entry.host})`);
      item.append(head, FactsView.el("blockquote", "", entry.request));
      if (entry.result && entry.result.detail) {
        item.append(FactsView.el("p", "why", entry.result.detail));
      }
      if (entry.why) {
        item.append(FactsView.el("p", "why", entry.why));
      }
      list.append(item);
    }
    root.append(list);
  }

  /**
   * Offer a text file for download, or say why there is none.
   *
   * :param text: The file contents, or null.
   * :param name: The file name.
   */
  static download(text, name) {
    const note = document.querySelector("#calendar-note");
    if (!text) {
      if (note) {
        note.textContent = "Add your move-in date first: the calendar holds steps with a date.";
      }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    if (note) {
      note.textContent = `Saved ${name}. Open it to add the dates, each with a reminder 3 days before.`;
    }
  }

  /**
   * Show what the privacy check decided for a test request.
   *
   * :param result: EgressGuard.check's result, or null to clear.
   */
  static guardResult(result) {
    const line = document.querySelector("#guard-result");
    if (!line) {
      return;
    }
    if (!result) {
      line.textContent = "";
      line.className = "guard-result";
      return;
    }
    line.className = `guard-result ${result.ok ? "pass" : "block"}`;
    line.textContent = result.ok
      ? "This request would go to the office site (after you allow it on a card)."
      : `This request would be stopped on this page: it contains ${result.matched.join(" and ")}.`;
  }

  /**
   * Format a yyyy-mm-dd date for reading, in UTC so the day never shifts.
   *
   * :param text: The date text.
   * :return: The readable date.
   */
  static date(text) {
    return new Date(`${text}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }

  /**
   * Name a plan event for the visitor.
   *
   * :param event: move_in, start or visa_expiry.
   * :return: The readable name.
   */
  static eventName(event) {
    return { move_in: "move-in", start: "job or study start", visa_expiry: "visa end" }[event] || event;
  }
}
