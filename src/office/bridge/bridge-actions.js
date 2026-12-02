// The read this office shares with other agent sites, through its action bridge. The
// bridge loads this module in a hidden frame on this site's origin, with no page.
import { RequirementsAction } from "../requirements-action.js";

/**
 * Shares get_requirements with every site. It returns only the public, cited facts the
 * office page shows, for a situation category, and nothing about any visitor, so "*" is
 * safe: a relocation service, a university or any newcomer's assistant may ask.
 */
class BridgeActions {
  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(RequirementsAction.definition({
      availability: "bridge",
      callerOrigins: ["*"],
    }));
  }
}

export const registerActions = BridgeActions.registerActions;
