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
   * Asks the visitor before this site's code contacts another origin, as the runtime's
   * consent card does for partner agents. The page sets it; the bridge frame, where a
   * calling site's runtime has already asked its visitor, leaves it null.
   * Signature: (origin, purpose, fields) => Promise<boolean>.
   */
  static consent = null;

  /**
   * :param url: The other site's bridge URL.
   * :param purpose: What the contact is for.
   * :param fields: What will be sent.
   * :return: A promise of a refusal object when the visitor declines, or null.
   */
  static async ask(url, purpose, fields) {
    if (!Checker.consent) return null;
    const origin = new URL(url).origin;
    if (await Checker.consent(origin, purpose, fields)) return null;
    return { ok: false, verdict: "cannot_verify", reason: `You declined to contact ${origin}. Nothing was sent, so there is no verdict.`, cannot_prove: [...CANNOT_PROVE] };
  }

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
  /**
   * :param label: An organizer name as a listing or an agent writes it.
   * :return: The known organizer's exact name, matched without case or spacing, or null.
   */
  static knownName(label) {
    const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const names = Object.keys(Checker.directory().organizers);
    const exact = names.find((name) => norm(name) === norm(label));
    if (exact || !norm(label)) return exact || null;
    // A shortened name, such as "Pier Nine", when it fits exactly one organizer.
    const partial = names.filter((name) => norm(label).split(" ").every((w) => norm(name).split(" ").includes(w)));
    return partial.length === 1 ? partial[0] : null;
  }

  static async check(args) {
    const name = Checker.knownName(args.organizer);
    if (!name && Object.keys(Checker.directory().organizers).length && !args._probing) {
      // No organizer named, or one written differently ("Fernquay Hall"): ask the ones this
      // checker knows, one by one, and use the one whose terms list the event.
      let declined = 0;
      for (const known of Object.keys(Checker.directory().organizers)) {
        const r = await Checker.check({ ...args, organizer: known, _probing: true });
        const text = (r.reasons || [r.reason]).join(" ");
        if (/declined/.test(text)) declined += 1;
        const unknown = r.verdict === "cannot_verify" && (["event_not_found", "event_not_named"].includes(r.reason_code) || /declined/.test(text));
        if (!unknown) return r;
      }
      if (declined) {
        return { ok: false, verdict: "cannot_verify", reason: "You declined to contact one or more organizer sites, so the event could not be looked up. Nothing was sent to those sites.", cannot_prove: [...CANNOT_PROVE] };
      }
    }
    const organizer = name ? Checker.directory().organizers[name] : null;
    if (organizer) args = { ...args, organizer: name };
    if (!organizer) {
      const known = Object.keys(Checker.directory().organizers).join(", ");
      return {
        ok: false,
        verdict: "cannot_verify",
        reason: `No organizer this checker knows lists this event${args.organizer ? ` (the listing names "${args.organizer}")` : ""}. Organizers it can check today: ${known}. Without the organizer's terms there is no face value to compare with, so no verdict.`,
        cannot_prove: [...CANNOT_PROVE],
      };
    }
    const fields = {};
    for (const key of ["event_id", "event_title", "date", "month_day", "tier_id", "tier_name", "quantity", "price", "price_basis", "currency"]) {
      if (args[key] !== undefined && args[key] !== "") fields[key] = args[key];
    }
    const declined = await Checker.ask(organizer.bridge, `ask ${args.organizer} to check a resale price`, fields);
    if (declined) return declined;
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
    const declined = await Checker.ask(market.bridge, `read listing ${args.id} on ${args.marketplace}`, { id: args.id });
    if (declined) return declined;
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
      currency: l.currency,
    });
    return { ...check, listing: l, listing_read_from: new URL(market.bridge).origin };
  }
}
