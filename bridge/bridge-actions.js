// The read Face Value Check shares with other agent sites: any site's agent can ask it
// where to check a listing. It runs in a hidden frame on this site's origin and does not
// contact an organizer itself, so every hop to an organizer gets the caller's own consent.
import { Checker } from "../js/checker.js";
import { Places } from "../js/places.js";
import { CheckSchema } from "../js/check-schema.js";

/**
 * Shares the listing router with every site: which organizer networks to ask, and the
 * exact fields to send them.
 */
class BridgeActions {
  static EVERY_SITE = ["*"];

  /**
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "check_listing",
      description: CheckSchema.BRIDGE_DESCRIPTION,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: CheckSchema.schema(),
      execute: BridgeActions.route,
    });
  }

  /**
   * A calling site's consent card covered this site only. So this frame does not contact
   * an organizer itself: it returns the organizers' agent networks and the exact fields,
   * and the caller's agent asks the organizer behind its own consent card.
   *
   * :param args: The listing fields.
   * :return: Where to ask and what to send.
   */
  static route(args) {
    const fields = {};
    for (const key of ["event_id", "event_title", "date", "month_day", "tier_id", "tier_name", "quantity", "price", "price_basis", "currency"]) {
      if (args[key] !== undefined && args[key] !== "") fields[key] = args[key];
    }
    const organizers = Object.entries(Places.organizers()).map(([name, o]) => ({ name, network: o.network, site: o.site }));
    const named = Checker.knownName(args.organizer);
    return {
      ok: true,
      verdict: "ask_the_organizer",
      reason: "Face Value Check does not contact an organizer on another site's behalf. Ask the organizer's agent network directly with these fields: its own code returns the verdict, behind your visitor's consent card.",
      ask: named ? organizers.filter((o) => o.name === named) : organizers,
      fields,
      shared_read: "check_resale_price",
    };
  }
}

export const registerActions = BridgeActions.registerActions;
