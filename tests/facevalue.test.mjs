// Node tests for the Face Value core. Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Check, Terms, VERDICT } from "../js/facevalue.js";

const terms = JSON.parse(readFileSync(new URL("./fixtures/resale-terms.json", import.meta.url), "utf8"));
const orchestraFri = { event_id: "winter-orchestra-2027-02-12" };

test("the demo terms are valid", () => {
  assert.deepEqual(Terms.problems(terms), []);
});

test("broken terms are reported, not used", () => {
  const bad = structuredClone(terms);
  bad.events[0].tiers[0].face_value = 68.005;
  const r = Check.listing(bad, { ...orchestraFri, tier_id: "stalls-a", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
  assert.match(r.reasons[0], /not valid/);
});

test("exactly what the buyer paid, fees included, is within a 0% cap", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 2, price: 75, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.WITHIN);
  assert.equal(r.cap_per_ticket, 75);
});

test("one cent over the cap is over", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 2, price: 75.01, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.OVER);
  assert.equal(r.readings[0].over_cap_total, 0.02);
});

test("2.4x face value is over the cap, with the overage for all tickets", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_name: "stalls a", quantity: 2, price: 163.2, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.OVER);
  assert.equal(r.readings[0].ratio_to_face_value, 2.4);
  assert.equal(r.readings[0].over_cap_total, 176.4);
  assert.equal(r.readings[0].asked_total, 326.4);
  assert.equal(r.readings[0].cap_total, 150);
  assert.equal(r.readings[0].paid_total, 150);
});

test("a 10% cap allows 10% over the paid price", () => {
  const ok = Check.listing(terms, { event_id: "quayside-jazz-2027-03-06", tier_name: "GA", quantity: 1, price: 48.4, price_basis: "per_ticket" });
  assert.equal(ok.verdict, VERDICT.WITHIN);
  const over = Check.listing(terms, { event_id: "quayside-jazz-2027-03-06", tier_name: "GA", quantity: 1, price: 48.41, price_basis: "per_ticket" });
  assert.equal(over.verdict, VERDICT.OVER);
});

test("a title with two performances needs the date", () => {
  const r = Check.listing(terms, { event_title: "Winter Orchestra", tier_name: "Stalls B", quantity: 1, price: 50, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
  assert.equal(r.candidates.length, 2);
  const dated = Check.listing(terms, { event_title: "Winter Orchestra", date: "2027-02-13", tier_name: "Stalls B", quantity: 1, price: 49.5, price_basis: "per_ticket" });
  assert.equal(dated.verdict, VERDICT.WITHIN);
});

test("a day with no year finds the performance", () => {
  const r = Check.listing(terms, { event_title: "Winter Orchestra", month_day: "02-12", tier_name: "Stalls A", quantity: 2, price: 160, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.OVER);
  assert.equal(r.event.date, "2027-02-12");
  const none = Check.listing(terms, { event_title: "Winter Orchestra", month_day: "02-14", tier_name: "Stalls A", quantity: 2, price: 160, price_basis: "per_ticket" });
  assert.equal(none.verdict, VERDICT.CANNOT_VERIFY);
});

test("a title with extra words is not bound to the organizer's event", () => {
  const r = Check.listing(terms, { event_title: "Fernquay Winter Orchestra Tribute Night", date: "2027-02-12", tier_name: "Stalls A", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
  assert.match(r.reasons[0], /tribute night/);
  const one = Check.listing(terms, { event_title: "Orchestra", date: "2027-02-12", tier_name: "Stalls A", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(one.verdict, VERDICT.CANNOT_VERIFY);
});

test("a total over the cap by one cent is over, even split per ticket", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 3, price: 225.01, price_basis: "total" });
  assert.equal(r.verdict, VERDICT.OVER);
  assert.equal(r.readings[0].over_cap_total, 0.01);
});

test("the ratio is also given against what the buyer paid", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 2, price: 75, price_basis: "per_ticket" });
  assert.equal(r.readings[0].ratio_to_face_value, 1.1);
  assert.equal(r.readings[0].ratio_to_price_paid, 1);
});

test("an impossible calendar date makes the terms invalid", () => {
  const bad = structuredClone(terms);
  bad.events[0].date = "2027-02-31";
  assert.ok(Terms.problems(bad).some((p) => p.includes("real date")));
});

test("a tier name with extra words is not bound to the plain tier", () => {
  const r = Check.listing(terms, { event_id: "quayside-jazz-2027-03-06", tier_name: "VIP Standing", quantity: 1, price: 40, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
  const alias = Check.listing(terms, { event_id: "quayside-jazz-2027-03-06", tier_name: "General Admission", quantity: 1, price: 40, price_basis: "per_ticket" });
  assert.equal(alias.tier.id, "standing");
});

test("a day that is not MM-DD is refused, and an inferred year is flagged", () => {
  const bad = Check.listing(terms, { event_title: "Winter Orchestra", month_day: "13-45", tier_name: "Stalls A", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(bad.verdict, VERDICT.CANNOT_VERIFY);
  const ok = Check.listing(terms, { event_title: "Winter Orchestra", month_day: "02-12", tier_name: "Stalls A", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.ok(ok.flags.some((f) => f.includes("no year")));
});

test("a face value of 0 makes the terms invalid", () => {
  const bad = structuredClone(terms);
  bad.events[0].tiers[0].face_value = 0;
  assert.ok(Terms.problems(bad).length > 0);
});

test("a lone letter is not guessed as a tier", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_name: "A", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
});

test("a cap with a fraction of a cent is rounded down", () => {
  const t = structuredClone(terms);
  t.events[2].tiers[0].face_value = 40.05;
  t.events[2].tiers[0].fees = { booking: 0 };
  const r = Check.listing(t, { event_id: "quayside-jazz-2027-03-06", tier_id: "standing", quantity: 1, price: 44.06, price_basis: "per_ticket" });
  assert.equal(r.cap_per_ticket, 44.05);
  assert.equal(r.verdict, VERDICT.OVER);
});

test("a listing in another currency is not compared", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 1, price: 70, price_basis: "per_ticket", currency: "EUR" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
});

test("the organizer's name in front of the title is ignored", () => {
  const r = Check.listing(terms, { event_title: "Fernquay Music Hall - Quayside Jazz Weekend", tier_name: "Standing", quantity: 1, price: 40, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.WITHIN);
});

test("a cap percent with decimals is computed in integers", () => {
  const t = structuredClone(terms);
  t.events[2].resale.cap_percent = 12.5;
  const r = Check.listing(t, { event_id: "quayside-jazz-2027-03-06", tier_id: "standing", quantity: 1, price: 49.5, price_basis: "per_ticket" });
  assert.equal(r.cap_per_ticket, 49.5);
  assert.equal(r.verdict, VERDICT.WITHIN);
});

test("results carry a reason code and the highest cap on the date", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "balcony-rear", quantity: 1, price: 34, price_basis: "per_ticket" });
  assert.equal(r.reason_code, "within_cap");
  assert.equal(r.highest_cap_on_this_date, 75);
  const none = Check.listing(terms, { event_title: "Some Other Show", tier_name: "Stalls A", quantity: 1, price: 10, price_basis: "per_ticket" });
  assert.equal(none.reason_code, "event_not_found");
});

test("broken shapes in the terms are reported", () => {
  const bad = structuredClone(terms);
  bad.publisher.name = " ";
  bad.events[0].tiers[0].fees = [1];
  bad.events[0].tiers[1].aliases = "Stalls";
  const p = Terms.problems(bad);
  assert.ok(p.some((x) => x.includes("publisher.name")));
  assert.ok(p.some((x) => x.includes("fees must be an object")));
  assert.ok(p.some((x) => x.includes("aliases must be a list")));
});

test("\"at\" and the organizer's name after a title are ignored", () => {
  const r = Check.listing(terms, { event_title: "Quayside Jazz Weekend at Fernquay Music", tier_name: "Standing", quantity: 1, price: 40, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.WITHIN);
});

test("the same tier name has a different face value on another date", () => {
  const fri = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 1, price: 70, price_basis: "per_ticket" });
  const sat = Check.listing(terms, { event_id: "winter-orchestra-2027-02-13", tier_id: "stalls-a", quantity: 1, price: 70, price_basis: "per_ticket" });
  assert.equal(fri.verdict, VERDICT.WITHIN);
  assert.equal(sat.verdict, VERDICT.OVER);
});

test("a partial tier name that fits two tiers is not guessed", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_name: "Balcony", quantity: 1, price: 30, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
  assert.deepEqual(r.candidates, ["Balcony Front", "Balcony Rear"]);
});

test("an unknown price basis decides only when both readings agree", () => {
  const both = Check.listing(terms, { ...orchestraFri, tier_id: "balcony-rear", quantity: 2, price: 30, price_basis: "unknown" });
  assert.equal(both.verdict, VERDICT.WITHIN);
  const split = Check.listing(terms, { ...orchestraFri, tier_id: "balcony-rear", quantity: 2, price: 60, price_basis: "unknown" });
  assert.equal(split.verdict, VERDICT.CANNOT_VERIFY);
  assert.equal(split.readings.length, 2);
  const single = Check.listing(terms, { ...orchestraFri, tier_id: "balcony-rear", quantity: 1, price: 60, price_basis: "unknown" });
  assert.equal(single.verdict, VERDICT.OVER);
});

test("more tickets than one buyer could buy is flagged", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-b", quantity: 6, price: 58, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.WITHIN);
  assert.equal(r.flags.length, 1);
});

test("an event with resale not allowed says so", () => {
  const r = Check.listing(terms, { event_id: "harbour-gala-2027-03-20", tier_id: "gala", quantity: 1, price: 90, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.NOT_PERMITTED);
});

test("an event the organizer does not list cannot be verified", () => {
  const r = Check.listing(terms, { event_title: "Some Other Show", tier_name: "Stalls A", quantity: 1, price: 10, price_basis: "per_ticket" });
  assert.equal(r.verdict, VERDICT.CANNOT_VERIFY);
});

test("every result lists what a price check cannot prove", () => {
  const r = Check.listing(terms, { ...orchestraFri, tier_id: "stalls-a", quantity: 1, price: 75, price_basis: "per_ticket" });
  assert.ok(r.cannot_prove.length >= 3);
});
