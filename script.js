// Face Value Check page: a form to check a listing with the organizer's own site, a
// box to check a Second Seat listing by id, and the receipts of what was sent.
import { Checker } from "./js/checker.js";

/**
 * The page object.
 */
class CheckerPage {
  /** Origins the visitor allowed for this tab. */
  static allowed = new Set();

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
    if (r.listing) add("Listing", `${r.listing.id} on ${r.listing_read_from}: ${r.listing.event_title}, ${r.listing.tier_name}, ${r.listing.quantity} x ${r.listing.price} ${r.listing.currency || r.currency || ""}`);
    if (r.event) add("Event", `${r.event.title}, ${r.event.date}${r.tier ? ", " + r.tier.name : ""}`);
    for (const reason of r.reasons || (r.reason ? [r.reason] : [])) add("", reason);
    for (const flag of r.flags || []) add("Also", flag);
    if (r.cap_per_ticket !== undefined && r.cap_per_ticket !== null) {
      add("Organizer's numbers", `face value ${r.face_value.toFixed(2)} + fees ${r.fees.toFixed(2)}; cap ${r.cap_per_ticket.toFixed(2)} ${r.currency} per ticket (${r.cap_rule})`);
    }
    for (const x of r.readings || []) {
      const over = x.over_cap_total > 0 ? `${x.over_cap_total.toFixed(2)} ${r.currency} over the cap in total` : "within the cap";
      if (x.basis === "total") add("Totals", `asked ${x.asked_total.toFixed(2)} ${r.currency} for all tickets; cap for all tickets ${x.cap_total.toFixed(2)} ${r.currency}`);
      add(x.basis === "total" ? "If the price is for all tickets" : "Per ticket", `${x.per_ticket.toFixed(2)} ${r.currency} = ${x.ratio_to_price_paid}x the listed price with fees (${x.ratio_to_face_value}x face value); ${over}`);
    }
    if (r.highest_cap_on_this_date !== undefined && r.highest_cap_on_this_date !== r.cap_per_ticket) {
      add("Watch out", `the dearest seat tier on this date has a cap of ${r.highest_cap_on_this_date.toFixed(2)} ${r.currency}; a cheaper seat listed under a dearer tier name would pass this check`);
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
   * Ask the visitor before this site's code contacts another origin. "Always for this
   * site" lasts until the tab is closed or reloaded.
   *
   * :param origin: The other site's origin.
   * :param purpose: What the contact is for.
   * :param fields: What will be sent.
   * :return: A promise of true when the visitor allows it.
   */
  static consent(origin, purpose, fields) {
    if (CheckerPage.allowed.has(origin)) return Promise.resolve(true);
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "consent";
      dialog.setAttribute("aria-labelledby", "consent-title");
      const h = document.createElement("h2");
      h.id = "consent-title";
      h.tabIndex = -1;
      h.textContent = `Contact ${origin.replace(/^https?:\/\//, "")}?`;
      const p = document.createElement("p");
      p.textContent = `This page's code will ${purpose}. It sends only:`;
      const pre = document.createElement("pre");
      pre.textContent = JSON.stringify(fields, null, 2);
      const note = document.createElement("p");
      note.className = "small";
      note.textContent = "No personal details, no seller details and no chat text. That site, like any site, sees your browser's network address.";
      // Each button settles the answer itself; Escape counts as "don't contact".
      const finish = (answer) => {
        if (answer === "always") CheckerPage.allowed.add(origin);
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(answer === "once" || answer === "always");
      };
      const once = document.createElement("button");
      once.textContent = "Allow";
      once.addEventListener("click", () => finish("once"));
      const always = document.createElement("button");
      always.textContent = "Always for this site in this tab";
      always.addEventListener("click", () => finish("always"));
      const no = document.createElement("button");
      no.className = "secondary";
      no.textContent = "Don't contact it";
      no.addEventListener("click", () => finish("no"));
      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish("no");
      });
      dialog.append(h, p, pre, note, once, always, no);
      document.body.append(dialog);
      dialog.showModal();
      h.focus();
    });
  }

  /**
   * Wire the forms.
   */
  start() {
    Checker.consent = CheckerPage.consent;
    const examples = {
      "hall-over": { organizer: "Fernquay Music Hall", event_title: "Fernquay Winter Orchestra", date: "2027-02-12", tier_name: "Stalls A", quantity: 2, price: 160, price_basis: "per_ticket" },
      "pier-over": { organizer: "Pier Nine Comedy", event_title: "Dockside Comedy Night", date: "2027-02-20", tier_name: "General", quantity: 2, price: 32, price_basis: "per_ticket" },
      "gala": { organizer: "Fernquay Music Hall", event_title: "Harbour Lights Charity Gala", date: "2027-03-20", tier_name: "Gala Seat", quantity: 1, price: 90, price_basis: "per_ticket" },
      "vague": { organizer: "Fernquay Music Hall", event_title: "Winter Orchestra", date: "", tier_name: "Balcony", quantity: 2, price: 120, price_basis: "unknown" },
    };
    for (const button of document.querySelectorAll("[data-example]")) {
      button.addEventListener("click", () => {
        const form = document.querySelector("#check-form");
        for (const [key, value] of Object.entries(examples[button.dataset.example])) {
          if (form.elements[key]) form.elements[key].value = value;
        }
        form.requestSubmit();
      });
    }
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
