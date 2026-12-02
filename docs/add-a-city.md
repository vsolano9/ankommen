# Add a city

Ankommen covers federal rules plus Berlin. Another city needs its own office sites,
because each city's offices publish their own process. The federal rules, the plan
engine, the privacy guard and the templates stay the same.

## 1. Research the city's pages

For each office step, find the city's official pages: registration (the city's
Bürgeramt or Einwohnermeldeamt), the immigration office (Ausländerbehörde), and any
city-specific notes for insurance or banking. Save each page and record it in
`data/research/src-pages/index.txt` (file, HTTP status, URL, UTC time, SHA-256), as the
existing research does. The site tests fail when a cited source was not fetched with
HTTP 200.

Add the city's facts to a research file in the existing shape: each fact has an English
claim, a short German quote copied from the page, the source URL and the date checked.
Put the city's process under each step's city block, keyed by the city:

```jsonc
"hamburg": {
  "how_en": ["Book an appointment at any Kundenzentrum (fact h3)."],
  "links": [{ "label": "Hamburg: Anmeldung", "url": "https://..." }]
}
```

## 2. Curate

In `scripts/curation.mjs`, set the city:

```js
city: { key: "hamburg", name: "Hamburg" },
```

Then check every curated sentence against its fact. Curated wording may not claim more
than the quote supports, and city rules that differ from Berlin (fees, online services,
where to go) belong in the city block or a note with its own fact.

Run `npm run data`, then `npm test`.

## 3. Publish the city's office sites

Give each office site its own origin in `config/sites.json` (for example
`ankommen-registration-hamburg.pages.dev`), and point the desk at them: its partner
tools and `allowed_peers` come from the same file. Create the Cloudflare Pages projects,
then run `node scripts/deploy.mjs`.

A desk can serve several cities by naming the city in each request ("Anmeldung documents
for a non-EU employee in Hamburg") and listing each city's office sites as partners.
Keep each request to the step, the situation category and the city.

## 4. Check

- `npm test`: data, citations, plan, guard, calendar and the agentify-website build
  check for every network.
- `node tests/e2e/ui-check.mjs` and `node tests/e2e/screens.mjs` with the sites served.
- `node vendor/agentify-website/scripts/check_partner.mjs <office network URL> --origin <desk origin>`
  for every office site.
- A live run with a real model (`tests/e2e/live-run.mjs`).
