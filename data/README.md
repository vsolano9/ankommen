# Data formats

`scripts/curate.mjs` writes these files from `data/research/` and `scripts/curation.mjs`. Do not edit them by hand.

## Office data: `offices/<site>.json`

Published by each office site as `data/office.js` and read by `src/shared/requirements.js`.

```jsonc
{
  "checked": "2026-12-02",                 // date the sources were fetched
  "office": { "id", "name_en", "short_en", "topic_en", "lede_en", "primary", "city" },
  "steps": [{
    "id": "anmeldung",
    "title_en": "...", "title_de": "...",
    "applies": { "groups": ["non_eu"] },  // optional audience; null = everyone
    "not_applies_en": "...", "not_applies_fact": "b75",
    "summary_en": "...",
    "deadline": { "text_en": "...", "basis": "BMG § 17(1)", "fact": "a1" },
    "deadline_variants": [{ "who": {...}, "text_en": "...", "basis": "...", "fact": "..." }],  // first match wins
    "glance": [{ "label": "Deadline", "value_en": "2 weeks after moving in", "who": {...}, "fact": "a1" }],
    "documents": [{ "en": "...", "de": "...", "who": { "groups": [...], "activities": [...] }, "fact": "a6" }],
    "notes": [{ "en": "...", "who": {...}, "fact": "..." }],
    "cost_en": "...", "cost_fact": "a19",
    "how_en": ["..."],
    "city": { "how_en": ["..."], "links": [{ "label": "...", "url": "https://..." }] },  // the covered city's process
    "facts": ["a1", "a3"]                // every fact the step cites
  }],
  "facts": { "a1": { "claim_en", "quote_de", "source_url", "source_title", "checked" } }
}
```

Audiences (`who`, `applies`) use two categories only: `groups` (`eu`, `ch` for Swiss citizens, `non_eu`) and `activities` (`employee`, `student`, `self_employed`, `other`). A missing list means everyone. Nothing about a person is ever an input.

## Desk data: `desk.json`

Read by `src/shared/plan.js`.

```jsonc
{
  "checked": "2026-12-02",
  "steps": [{
    "id": "krankenversicherung",
    "title_en": "...", "title_de": "...",
    "office": "krankenkasse",              // site id with the details, or null
    "applies": { "groups": ["non_eu"] },   // optional
    "requires": ["anmeldung"],             // steps that must come first; a step is never due after one that needs it
    "ideally_after": ["anmeldung"],        // steps best done first: they set the order, not the deadline
    "due": { "event": "move_in" | "start" | "visa_expiry", "days": 14, "months": 1,
             "direction": "after" | "before", "text_en": "...", "fact": "a1" },
    "due_variants": [{ "who": { "activities": ["employee"] }, "due": {...} }],  // first match wins
    "what_en": "...",
    "facts": ["..."]
  }],
  "facts": { ... },
  "unverified": [{ "claim", "why" }]
}
```

`days` counts calendar days. `months` counts calendar months, ending on the same day number or on the last day of a shorter month.
