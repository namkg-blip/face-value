// Face Value Check page: a form to check a listing with the organizer's own site, a
// box to check a Second Seat listing by id, and the receipts of what was sent.
import { Checker } from "./js/checker.js";

/**
 * The page object.
 */
class CheckerPage {
  constructor() {
    this.history = [];
  }

  /**
   * :return: The organizers and marketplaces known here, and the checks made in this tab.
   */
  getState() {
    const dir = Checker.directory();
    return {
      checker: "Face Value Check",
      how_it_works: "The verdict comes from the event organizer's own site, through its action bridge: this site sends only the event, date, seat tier, quantity and price, and shows the organizer's answer.",
      organizers_with_terms: Object.entries(dir.organizers).map(([name, o]) => ({ name, site: o.site })),
      marketplaces_readable: Object.entries(dir.marketplaces).map(([name, m]) => ({ name, site: m.site })),
      checks_in_this_tab: this.history.slice(0, 5),
      page_facts: CheckerPage.pageFacts(),
    };
  }

  /**
   * :param args: organizer plus listing fields.
   * :return: A promise of the check, also shown on the page.
   */
  async check(args) {
    let result;
    try {
      result = await Checker.check(args);
    } catch (error) {
      result = { ok: false, reason: "Could not reach the organizer's site, so there is no verdict.", cannot_prove: [] };
    }
    this.remember(result);
    return result;
  }

  /**
   * :param args: {marketplace, id}.
   * :return: A promise of the check, also shown on the page.
   */
  async checkMarketListing(args) {
    let result;
    try {
      result = await Checker.checkMarketListing(args);
    } catch (error) {
      result = { ok: false, reason: "Could not reach the marketplace or the organizer's site, so there is no verdict.", cannot_prove: [] };
    }
    this.remember(result);
    return result;
  }

  /**
   * :param result: A check result.
   */
  remember(result) {
    this.history.unshift(result);
    CheckerPage.show(result);
  }

  /**
   * :return: Facts that only the page's HTML holds.
   */
  static pageFacts() {
    if (typeof document === "undefined") return {};
    const facts = {};
    for (const el of document.querySelectorAll("[data-fact]")) {
      facts[el.dataset.fact] = el.getAttribute("href") || el.textContent.trim();
    }
    return facts;
  }

  /**
   * Show a verdict card.
   *
   * :param r: A check result.
   */
  static show(r) {
    const out = typeof document === "undefined" ? null : document.querySelector("#result");
    if (!out) return;
    const verdicts = {
      within_cap: ["Within the organizer's cap", "ok"],
      over_cap: ["Over the organizer's cap", "bad"],
      resale_not_permitted: ["The organizer does not allow resale", "bad"],
      cannot_verify: ["Cannot verify", "warn"],
    };
    const [title, tone] = r.ok === false && !r.verdict ? ["Could not check", "warn"] : verdicts[r.verdict] || ["Could not check", "warn"];
    const card = document.createElement("article");
    card.className = `verdict ${tone}`;
    const h = document.createElement("h3");
    h.textContent = title;
    card.append(h);
    const add = (label, text) => {
      const p = document.createElement("p");
      if (label) {
        const b = document.createElement("b");
        b.textContent = `${label}: `;
        p.append(b);
      }
      p.append(text);
      card.append(p);
    };
    if (r.listing) add("Listing", `${r.listing.id} on ${r.listing_read_from}: ${r.listing.event_title}, ${r.listing.tier_name}, ${r.listing.quantity} x ${r.listing.price} USD`);
    if (r.event) add("Event", `${r.event.title}, ${r.event.date}${r.tier ? ", " + r.tier.name : ""}`);
    for (const reason of r.reasons || (r.reason ? [r.reason] : [])) add("", reason);
    for (const flag of r.flags || []) add("Also", flag);
    if (r.cap_per_ticket !== undefined && r.cap_per_ticket !== null) {
      add("Organizer's numbers", `face value ${r.face_value.toFixed(2)} + fees ${r.fees.toFixed(2)}; cap ${r.cap_per_ticket.toFixed(2)} ${r.currency} per ticket (${r.cap_rule})`);
    }
    for (const x of r.readings || []) {
      const over = x.over_cap_total > 0 ? `${x.over_cap_total.toFixed(2)} ${r.currency} over the cap in total` : "within the cap";
      add(x.basis === "total" ? "If the price is for all tickets" : "Per ticket", `${x.per_ticket.toFixed(2)} ${r.currency} = ${x.ratio_to_price_paid}x what the buyer paid (${x.ratio_to_face_value}x face value); ${over}`);
    }
    if (r.candidates?.length) add("Which one?", r.candidates.join(", "));
    if (r.receipt) add("Sent", `to ${r.receipt.at}: ${JSON.stringify(r.receipt.sent)}. Not sent: ${r.receipt.not_sent}.`);
    const list = document.createElement("ul");
    list.className = "cannot";
    for (const line of r.cannot_prove || []) {
      const li = document.createElement("li");
      li.textContent = `Cannot show ${line}`;
      list.append(li);
    }
    card.append(list);
    out.prepend(card);
  }

  /**
   * Wire the forms.
   */
  start() {
    const organizer = document.querySelector("#c-organizer");
    for (const name of Object.keys(Checker.directory().organizers)) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      organizer.append(option);
    }
    document.querySelector("#check-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const f = Object.fromEntries(new FormData(event.target));
      this.check({ ...f, quantity: Number(f.quantity), price: Number(f.price) });
    });
    document.querySelector("#listing-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const f = Object.fromEntries(new FormData(event.target));
      this.checkMarketListing({ marketplace: "Second Seat", id: f.id.trim() });
    });
  }
}

/**
 * The page's export: one page object.
 */
export class App {
  static page = new CheckerPage();
}

if (typeof document !== "undefined") {
  App.page.start();
}
