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
    title.append(" ", FactsView.el("span", "de", step.title_de));
    const mark = FactsView.el("label", "done-mark");
    const box = FactsView.el("input");
    box.type = "checkbox";
    box.checked = Boolean(step.done);
    box.dataset.done = step.id;
    mark.append(box, " Mark done");
    head.append(title, FactsView.el("span", "badge", step.done ? "Done" : STATUS_TEXT[step.status]), mark);
    item.append(head);
    if (step.due) {
      const due = FactsView.el("p", "due");
      if (step.needed_for) {
        const own = step.own_due ? `its own deadline is ${PlanView.date(step.own_due)}` : "it has no deadline of its own";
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
    if (step.after.length) {
      item.append(FactsView.el("p", "after", `After: ${step.after.map((id) => (titles[id] || id).toLowerCase()).join("; ")}`));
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
      head.append(FactsView.el("strong", "", OUTCOME_TEXT[entry.outcome] || entry.outcome), ` · ${entry.label} (${entry.host})`);
      item.append(head, FactsView.el("blockquote", "", entry.request));
      if (entry.why) {
        item.append(FactsView.el("p", "why", entry.why));
      }
      list.append(item);
    }
    root.append(list);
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
