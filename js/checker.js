// Face Value Check: asks an event organizer's own site whether a resale price is within
// its published cap, and keeps a receipt of exactly what was sent where. No page access,
// so the page, the site actions and the bridge frame use this one module.
import { BridgeCall } from "./bridge-call.js";
import { CANNOT_PROVE } from "./facevalue.js";
import { Places } from "./places.js";

/**
 * The checks and their receipts.
 */
export class Checker {
  /**
   * :return: The organizers and marketplaces this checker knows, by name.
   */
  static directory() {
    return { organizers: Places.organizers(), marketplaces: Places.marketplaces() };
  }

  /**
   * Ask the organizer's site to check a listing.
   *
   * :param args: organizer plus the listing fields Check.listing takes.
   * :return: A promise of {ok, verdict, ..., receipt} or {ok: false, reason}.
   */
  static async check(args) {
    const organizer = Checker.directory().organizers[args.organizer];
    if (!organizer) {
      const known = Object.keys(Checker.directory().organizers).join(", ");
      return {
        ok: false,
        verdict: "cannot_verify",
        reason: `${args.organizer || "This organizer"} publishes no resale terms this checker can read. Organizers it can check today: ${known}. Without the organizer's terms there is no face value to compare with, so no verdict.`,
        cannot_prove: [...CANNOT_PROVE],
      };
    }
    const fields = {};
    for (const key of ["event_id", "event_title", "date", "month_day", "tier_id", "tier_name", "quantity", "price", "price_basis"]) {
      if (args[key] !== undefined && args[key] !== "") fields[key] = args[key];
    }
    const result = await BridgeCall.read(organizer.bridge, "check_resale_price", fields, args.organizer);
    return {
      ok: true,
      ...result,
      receipt: {
        asked: args.organizer,
        at: new URL(organizer.bridge).origin,
        sent: fields,
        not_sent: "no personal details, no seller details and no chat text (the organizer's site, like any site, sees the browser's network address)",
      },
    };
  }

  /**
   * Read a public listing from a marketplace that shares its board, then check it.
   *
   * :param args: {marketplace, id}.
   * :return: A promise of the check with the listing, or a refusal.
   */
  static async checkMarketListing(args) {
    const market = Checker.directory().marketplaces[args.marketplace];
    if (!market) {
      return { ok: false, reason: `This checker cannot read listings from ${args.marketplace}. Paste the listing's details instead.` };
    }
    const read = await BridgeCall.read(market.bridge, "get_listing", { id: args.id }, args.marketplace);
    if (!read.ok) return { ok: false, reason: read.reason };
    const l = read.listing;
    const check = await Checker.check({
      organizer: l.organizer,
      event_title: l.event_title,
      date: l.date || undefined,
      tier_name: l.tier_name,
      quantity: l.quantity,
      price: l.price,
      price_basis: l.price_basis,
    });
    return { ...check, listing: l, listing_read_from: new URL(market.bridge).origin };
  }
}
