// Registers the arrival desk's actions with the agent runtime. agent-manifest.json loads
// this module through "actions.module"; the names in "actions.agentTools" become
// website_<name> tools. Every rule lives in the page object and shared/plan.js.
import { App } from "./desk-page.js";
import { DESK } from "./data/desk.js";
import { GROUPS, ACTIVITIES } from "./shared/requirements.js";
import { OFFICE_PAGES } from "./data/links.js";

const DATE = { type: "string", maxLength: 10 };

/**
 * The desk's actions: read and set the situation, read the plan, read private details.
 */
class SiteActions {
  /**
   * Register the actions.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "get_situation",
      description: "Read the visitor's situation on this page: group (eu or non_eu), activity, move-in date, job or study start date, visa end date, today's date, and whether private details are filled in. Changes nothing. Call it at the start of each turn that needs it: the visitor can also change the form.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getSituation(),
    });
    actions.register({
      name: "set_situation",
      description: "Call it only when the visitor tells you a fact of their situation. Fills in the form on this page: only the fields you pass change. Dates as yyyy-mm-dd; an empty string clears a date. Returns the updated situation, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          group: { type: "string", enum: GROUPS, description: "eu for citizens of the EU, Iceland, Liechtenstein or Norway; ch for Swiss citizens; non_eu otherwise." },
          activity: { type: "string", enum: ACTIVITIES, description: "The main activity in Germany." },
          move_in: { ...DATE, description: "The day they move (or moved) into their home in Germany." },
          start: { ...DATE, description: "The first day of the job or of studies." },
          visa_expiry: { ...DATE, description: "Non-EU only: the last day of the entry visa or current permit." },
        },
      },
      execute: (args) => App.page.setSituation(args),
    });
    actions.register({
      name: "get_plan",
      description: "Read the visitor's ordered steps with due dates worked out from their dates, what each step is, which office site has the details and its page link (office_page), sources, and done true for steps the visitor finished. Changes nothing. Call it after get_situation, before you give steps or dates. Never work out a date yourself.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.planWithLinks,
    });
    actions.register({
      name: "mark_step_done",
      description: "Call it only when the visitor says they finished a step, or asks to undo that. Ticks or unticks the step on this page; get_plan then shows done true for it. Returns ok false with a reason for an unknown step id.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["step", "done"],
        properties: {
          step: { type: "string", enum: DESK.steps.map((step) => step.id), description: "The step id from get_plan." },
          done: { type: "boolean", description: "True when the visitor finished it." },
        },
      },
      execute: (args) => App.page.markDone(args.step, args.done),
    });
    actions.register({
      name: "get_private_details",
      description: "Read the name and address the visitor typed into the private box on this page. Call it only to draft a letter, email or form for the visitor. Never put these details in a request to another site: the page blocks such requests.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getPrivateDetails(),
    });
  }

  /**
   * Read the plan and add each office's page link, so the agent can send the visitor there.
   *
   * :return: The plan, or {ok: false, reason, field}.
   */
  static planWithLinks() {
    const plan = App.page.plan();
    if (!plan.ok) {
      return plan;
    }
    return {
      ...plan,
      steps: plan.steps.map((step) => ({ ...step, office_page: step.office && OFFICE_PAGES[step.office] ? OFFICE_PAGES[step.office].url : null })),
    };
  }
}

export const registerActions = SiteActions.registerActions;
