// Registers the office page's actions with the agent runtime. agent-manifest.json loads
// this module through "actions.module"; the names in "actions.agentTools" become
// website_<name> tools.
import { RequirementsAction } from "./requirements-action.js";
import { App } from "./office-page.js";

/**
 * The office page's actions: one read. Answering also shows the same situation on the
 * page, so the visitor sees what the assistant read.
 */
class SiteActions {
  /**
   * Register the actions.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(RequirementsAction.definition({ execute: SiteActions.readAndShow }));
  }

  /**
   * Read the requirements and show that situation on the page.
   *
   * :param args: The validated {step, group, activity}.
   * :return: The requirements or {ok: false, reason, field}.
   */
  static readAndShow(args) {
    const result = RequirementsAction.execute(args);
    if (result.ok) {
      App.page.show({ group: args.group, activity: args.activity });
    }
    return result;
  }
}

export const registerActions = SiteActions.registerActions;
