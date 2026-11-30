// Registers Face Value Check's operations with the agent runtime. All three only read:
// they ask other sites' shared reads and show the answer.
import { App } from "./script.js";
import { CheckSchema } from "./js/check-schema.js";

/**
 * Describes the checker page's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.checkAction());
    actions.register(SiteActions.marketAction());
  }

  /**
   * :return: The read action for what this checker knows.
   */
  static readStateAction() {
    return {
      name: "get_checker_state",
      description: "Read how Face Value Check works, the organizers whose published resale terms it can check, the marketplaces whose public listings it can read, the last checks made in this tab and the page's facts. Call it before saying which organizers or marketplaces you can check.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    };
  }

  /**
   * :return: The check of a listing the visitor describes or pastes.
   */
  static checkAction() {
    return {
      name: "check_listing",
      description: CheckSchema.CHECK_DESCRIPTION,
      effect: "read",
      inputSchema: CheckSchema.schema(),
      execute: (args) => App.page.check(args),
    };
  }

  /**
   * :return: The check of a public marketplace listing by id.
   */
  static marketAction() {
    return {
      name: "check_market_listing",
      description: "Read one public listing from a marketplace this checker can read (Second Seat, ids such as ss-101) through that marketplace's action bridge, then ask the listing's organizer to check its price. Report the verdict, numbers, receipt and cannot_prove as they are. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["marketplace", "id"],
        properties: {
          marketplace: { type: "string", enum: ["Second Seat"], description: "The marketplace." },
          id: { type: "string", maxLength: 20, description: "The listing id, such as ss-101." },
        },
      },
      execute: (args) => App.page.checkMarketListing(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
