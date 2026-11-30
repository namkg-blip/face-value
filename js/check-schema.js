// The input of Face Value Check's check_listing, shared by the page action and the
// bridge, so a partner's agent and this page's agent call it the same way.
import { ListingSchema } from "./listing-schema.js";

/**
 * Builds the check_listing schema and description.
 */
export class CheckSchema {
  static BRIDGE_DESCRIPTION = "For another site's agent: tells you which organizer's agent network to ask about a resale listing and which fields to send. Face Value Check does not contact the organizer for you; the organizer's own code gives the verdict when you ask it. Changes nothing.";

  static CHECK_DESCRIPTION = "Check a resale listing against the event organizer's own published resale terms. Put the listing's details in the fields exactly as the listing gives them: do not guess a date, seat tier or price basis it does not state (use price_basis unknown when it does not say whether the price is per ticket or for all tickets). This site's code sends only these fields to the organizer's site, whose own code returns the verdict: within_cap, over_cap, resale_not_permitted or cannot_verify, with reasons, numbers, a receipt of what was sent and a cannot_prove list. Report them as they are. Changes nothing.";

  /**
   * :return: The listing schema plus the organizer.
   */
  static schema() {
    const base = ListingSchema.schema();
    return {
      ...base,
      required: [...base.required],
      properties: {
        organizer: { type: "string", maxLength: 80, description: "The event's organizer or venue, as the listing names it, such as Fernquay Music Hall. Leave it out when the listing does not say: the checker asks the organizers it knows." },
        ...base.properties,
      },
    };
  }
}
