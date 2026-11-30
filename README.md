# Face Value

**Is that resale ticket price fair? Ask the organizer, not the seller.**

Face Value is four open agentic websites on four origins that check a resale ticket price against the price the event's organizer publishes, with the organizer's own code:

| Site | Role | Agent network |
|---|---|---|
| [Face Value Check](https://namkg-blip.github.io/face-value/) (this repo) | A fan pastes a resale post from anywhere. The assistant reads it, the organizer's code checks it, and the page shows the organizer's numbers, a receipt of what was sent, and what a price check cannot prove. | `https://namkg-blip.github.io/face-value/face_value_check` |
| [Fernquay Music Hall](https://fv-demo-hall.github.io/) ([repo](https://github.com/fv-demo-hall/fv-demo-hall.github.io)) | A made-up organizer. Publishes face values, fees, per-buyer limits and resale caps in one file, and shares a price check with every site. | `https://fv-demo-hall.github.io/fernquay_music_hall` |
| [Pier Nine Comedy](https://fv-demo-pier.github.io/) ([repo](https://github.com/fv-demo-pier/fv-demo-pier.github.io)) | A second made-up organizer with a different rule: up to 20% over face value, fees not counted. Same shared check, no new code in the other sites. | `https://fv-demo-pier.github.io/pier_nine_comedy` |
| [Second Seat](https://fv-demo-resale.github.io/) ([repo](https://github.com/fv-demo-resale/fv-demo-resale.github.io)) | A made-up resale board. Refuses a listing over the organizer's cap before it goes up. | `https://fv-demo-resale.github.io/second_seat` |

## Why

The face value of a ticket is a fact only the organizer holds. A resale site does not know it, and neither does the fan looking at a post. A single ticketing company can cap resale inside its own marketplace, but a post on another site or in a chat group is not covered. Face Value lets an organizer publish its terms once, on its own site, so any marketplace or fan's agent can check against the same numbers, with no central registry and no partnership deal.

## How it uses the open agentic web

- **Numbers never pass through a model.** The checker's and the marketplace's code call the organizer's shared read `check_resale_price` through the organizer's action bridge, in a hidden frame on the organizer's origin (the spec runtime's `ActionBridgeClient`, see `js/bridge-call.js`). The model only reads the post and explains the answer.
- **Agents ask agents, after consent.** For open questions, the checker's agent asks Fernquay Music Hall's or Second Seat's agent network behind the runtime's consent card. When this page's own code asks another site's bridge for a price check, the page asks first too, showing the origin and the exact fields.
- **Callable by peers.** This site's bridge shares `check_listing` with every site, so another site's agent can ask Face Value Check which organizer to ask and with which fields. The checker does not contact the organizer on another site's behalf, so the caller's own consent card covers that hop.
- **Ambiguity is a verdict.** No date for a show with two performances, a tier name that fits two tiers, or a price that may be per ticket or for all tickets gives `cannot_verify` with what is missing, never a guess.
- **Bring your own key.** The visitor picks the LLM provider and key in the settings. No site pays for or sees model calls.

## Tools for others

- [face-value-terms 0.1](https://namkg-blip.github.io/face-value/terms-format.html): a small JSON format for an organizer's face values and resale rules, with a JSON Schema (`face-value-terms-0.1.schema.json`).
- `tools/check_terms.mjs`: validates a terms file and prints the price table checkers will compute.
  ```
  node tools/check_terms.mjs https://fv-demo-hall.github.io/resale-terms.json
  ```
- `js/facevalue.js`: the checking core (integer cents, no network). Tests: `node --test "tests/*.test.mjs"`.

## Limits

- Demo data: the hall, the marketplace, the events, the prices and the listings are made up.
- A price check cannot show that a seller holds the tickets, that a listing is live, or whether a seller resells as a business. It applies an organizer's published terms, not any law, and is not legal advice.
- The checker reads only organizers and marketplaces it lists (`js/places.js`). An organizer that publishes no terms gets no verdict.
- The browser runtime lives as long as the page. Listings made on Second Seat stay in that tab.

## Credits and license

The `runtime/` folder is Cognizant AI Lab's browser runtime from https://github.com/cognizant-ai-labs/agentic-web, copied unchanged, under the Apache License 2.0 (LICENSE). The rest of this repository is under the same license. Built for the Open Agentic Web Challenge with AI coding tools.
