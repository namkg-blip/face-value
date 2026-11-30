#!/usr/bin/env node
// Checks a face-value-terms file before an organizer publishes it, and prints its price
// table. Uses the same core as the sites, so what passes here is what checkers read.
//
//   node tools/check_terms.mjs resale-terms.json
//   node tools/check_terms.mjs https://fv-demo-hall.github.io/resale-terms.json
import { readFile } from "node:fs/promises";
import { PriceTable, Terms } from "../js/facevalue.js";

/**
 * Command-line entry point.
 */
class CheckTerms {
  /**
   * :param url: An https address.
   * :return: A promise of the body text.
   * :raises Error: On a status other than 2xx.
   */
  static async fetchText(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  }

  /**
   * :param argv: Command-line arguments after the script name.
   * :return: A promise of the exit code: 0 when valid, 1 otherwise.
   */
  static async main(argv) {
    const source = argv[0];
    if (!source) {
      console.error("Usage: node tools/check_terms.mjs <file or https URL>");
      return 1;
    }
    let doc;
    try {
      const text = /^https?:\/\//.test(source)
        ? await CheckTerms.fetchText(source)
        : await readFile(source, "utf8");
      doc = JSON.parse(text);
    } catch (error) {
      console.error(`ERROR: could not read ${source}: ${error.message}`);
      return 1;
    }
    const problems = Terms.problems(doc);
    for (const p of problems) console.error(`ERROR: ${p}`);
    if (problems.length) return 1;
    for (const ev of PriceTable.events(doc)) {
      console.log(`${ev.id}  ${ev.title}  ${ev.date}  resale ${ev.resale}  limit ${ev.per_buyer_limit}`);
      for (const t of ev.tiers) {
        console.log(`  ${t.name.padEnd(16)} face ${t.face_value.toFixed(2)}  fees ${t.fees.toFixed(2)}  paid ${t.paid.toFixed(2)}  cap ${t.cap_per_ticket === null ? "no resale" : t.cap_per_ticket.toFixed(2)} ${doc.currency}`);
      }
    }
    console.log(`OK: ${source} is a valid face-value-terms/0.1 file with ${doc.events.length} events.`);
    return 0;
  }
}

process.exitCode = await CheckTerms.main(process.argv.slice(2));
