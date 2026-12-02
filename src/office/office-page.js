// The office page: a situation picker and the cited requirements for it.
// The page's own controls and the assistant's actions call the same methods.
import { OFFICE } from "./data/office.js";
import { Requirements } from "./shared/requirements.js";
import { FactsView } from "./shared/facts-view.js";

/**
 * Keeps the chosen situation and renders the step's requirements for it.
 */
export class OfficePage {
  /**
   * Create the page for one office's data.
   *
   * :param office: The office data module's OFFICE.
   */
  constructor(office) {
    this.office = office;
    this.situation = { group: "non_eu", activity: "employee" };
  }

  /**
   * Return the requirements of a step for a situation, without changing the page.
   *
   * :param args: {step, group, activity}.
   * :return: The requirements or {ok: false, reason, field}.
   */
  requirements(args) {
    return Requirements.forSituation(this.office, args.step, args);
  }

  /**
   * Show a situation on the page, as the picker does.
   *
   * :param situation: {group, activity}.
   * :return: {ok: true, situation} or {ok: false, reason, field}.
   */
  show(situation) {
    const checked = Requirements.checkSituation(situation);
    if (!checked.ok) {
      return checked;
    }
    this.situation = checked.situation;
    this.render();
    return { ok: true, situation: this.situation };
  }

  /**
   * Render every step of this office for the current situation.
   */
  render() {
    const root = document.querySelector("#requirements");
    if (!root) {
      return;
    }
    root.replaceChildren();
    for (const step of this.office.steps) {
      const result = Requirements.forSituation(this.office, step.id, this.situation);
      root.append(FactsView.step(result));
    }
    for (const input of document.querySelectorAll("#situation input")) {
      input.checked = input.value === this.situation[input.name];
    }
  }

  /**
   * Wire the situation picker and render the first view.
   */
  mount() {
    const form = document.querySelector("#situation");
    form?.addEventListener("change", () => {
      const data = new FormData(form);
      this.show({ group: data.get("group"), activity: data.get("activity") });
    });
    this.render();
  }
}

/**
 * The page object that site.js and site-actions.js share.
 */
export const App = { page: new OfficePage(OFFICE) };

if (typeof document !== "undefined") {
  App.page.mount();
}
