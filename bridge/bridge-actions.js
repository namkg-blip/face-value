// The read Face Value Check shares with other agent sites: any site's agent can ask it to
// check a listing. It runs in a hidden frame on this site's origin and asks the
// organizer's own bridge in turn, so the verdict still comes from the organizer's code.
import { Checker } from "../js/checker.js";
import { CheckSchema } from "../js/check-schema.js";

/**
 * Shares the listing check with every site. It returns only the organizer's public terms
 * applied to the fields the caller sends.
 */
class BridgeActions {
  static EVERY_SITE = ["*"];

  /**
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "check_listing",
      description: CheckSchema.CHECK_DESCRIPTION,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: CheckSchema.schema(),
      execute: (args) => Checker.check(args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
