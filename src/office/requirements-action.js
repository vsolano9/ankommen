// The one read every office shares: its step's requirements for a situation.
// The page's action (site-actions.js) and the bridge's (bridge/bridge-actions.js) both
// use this definition, so the network's instructions fit both and the rules live once.
import { OFFICE } from "./data/office.js";
import { Requirements, GROUPS, ACTIVITIES } from "./shared/requirements.js";

/**
 * Builds the get_requirements action definition.
 */
export class RequirementsAction {
  /**
   * Describe the read.
   *
   * :param extra: Fields to add, such as availability and callerOrigins for the bridge.
   * :return: The action definition.
   */
  static definition(extra) {
    return {
      name: "get_requirements",
      description: "Read who must do this step, the deadline, the documents to bring, the cost, how it works in Berlin and the official sources, for one situation. Changes nothing. Call it before answering about this step.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["step", "group", "activity"],
        properties: {
          step: {
            type: "string",
            enum: OFFICE.steps.map((step) => step.id),
            description: "The step to read.",
          },
          group: {
            type: "string",
            enum: GROUPS,
            description: "eu for citizens of the EU, Iceland, Liechtenstein or Norway; ch for Swiss citizens; non_eu otherwise.",
          },
          activity: {
            type: "string",
            enum: ACTIVITIES,
            description: "The person's main activity in Germany.",
          },
        },
      },
      execute: RequirementsAction.execute,
      ...extra,
    };
  }

  /**
   * Run the read on the office data.
   *
   * :param args: The validated {step, group, activity}.
   * :return: The requirements or {ok: false, reason, field}.
   */
  static execute(args) {
    return Requirements.forSituation(OFFICE, args.step, args);
  }
}
