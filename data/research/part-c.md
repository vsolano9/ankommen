# Part C: 2027 values, arrivals figure, link check (checked 2026-12-02)

Data: `part-c.json` (4 updates, 1 arrivals figure, 14 facts `c1`-`c14`, 65 links, 5 unverified
items). Raw pages: `src-pages/c-*`, each logged in `src-pages/index.txt` (file, HTTP status, URL,
UTC, SHA-256), including the failed fetches. Each update has one main `fact` and optional
`supporting_facts` in the part-a/part-b fact format.

A script checked every `quote_de` against the text of the saved page. It normalised whitespace
and soft hyphens, and read PDFs with `pdftotext`. All 14 quotes were found: 13 exactly, and c8
segment by segment around its `[…]`. The elision removes only the BAföG paragraph reference. c8
and c9 were also found in the HTML copy of the same notice. As a negative test, the check rejected
quotes whose numbers had been altered (84.510, 993, 18,64, 1,84, 7 102,50). The last index row for
every cited URL is HTTP 200, which is what `tests/site` requires.

## 2027 values

| Key | Status | Value | Main source |
| --- | --- | --- | --- |
| `versicherungspflichtgrenze_2027` | final (adopted, not yet promulgated) | EUR 84,150 a year / EUR 7,012.50 a month, due from 1 Jan 2027 | BundesratKOMPAKT 1070 (c1), regulation text Drs. 576/26 (c2), Bundesrat decision 576/26(B) (c3) |
| `blue_card_2027` | unknown | not published yet; due by 31 Dec 2026 | § 18g(7) AufenthG (c4) |
| `student_funds_2027` | final | EUR 992 a month (same as 2026) | BMI notice BAnz AT 31.08.2026 B1 (c8, c9) |
| `rundfunkbeitrag_2027` | unknown | EUR 18.36 still applies; KEF recommends EUR 18.64 from 2027 | rundfunkbeitrag.de (c10), KEF (c11), BVerfG (c12), Rhineland-Palatinate (c14) |

- **Versicherungspflichtgrenze**: The cabinet adopted the regulation on 7 Oct 2026, and the
  Bundesrat consented without conditions on 20 Nov 2026. It was not yet in the Bundesgesetzblatt on
  2 Dec 2026: the recht.bund.de search and the BGBl. I issues up to Nr. 364 do not include it. The
  BMAS page still says "Noch nicht veröffentlicht". It is due in force on 1 Jan 2027. Draft fact b24
  is superseded. Fact b6 (2026) stays correct until 31 Dec 2026.
- **Blue Card**: The newest Bundesanzeiger notice on the minimum salaries is BAnz AT 18.12.2025 B3,
  with the 2026 values. The Berlin page still shows the 2026 values. A derived figure, not
  official: 50 % / 45.3 % of the 2027 pension ceiling (EUR 8,850 a month, c7) gives EUR 4,425.00 /
  EUR 4,009.05 a month. The same formula reproduces the official 2026 figures. Do not show it as
  official.
- **Student funds**: The BMI published the 2027 amount on 31 Aug 2026, as § 2(3) AufenthG
  requires. EUR 992 applies to §§ 16b, 16c, 16e and 16f, except language courses that do not
  prepare for study; those need 10 % more under § 2(3) sentence 6. The study permit is § 16b, as
  the Berlin study page states (b74). The amount is reduced when rent and utilities are below
  EUR 380. The Bundesanzeiger HTML view is session-bound, so the facts cite the public PDF link.
- **Rundfunkbeitrag**: The fee is set in the RFinStV, and any change needs all 16 state parliaments
  (c14). The Länder froze the fee for two years in Dec 2024 (c12). The KEF (20 Feb 2026) recommends
  EUR 18.64 from 1 Jan 2027, assuming a state treaty (c11). The Rundfunkkommission chair said the
  Länder still had to discuss the recommendation, and the rlp.de news shows nothing newer. The
  Beitragsservice (home page and press releases to 05.11.2026) shows EUR 18.36 and no change. The
  Bavarian law portal lists the RFinStV as last amended by the treaty of 14 Mar 2025. The
  Constitutional Court scheduled a hearing of ARD/ZDF's complaints for 23 Jun 2026; none of its 79
  press releases of 2026 is a ruling. One gap remains: the 8th Medienänderungsstaatsvertrag appears
  on none of the saved pages.

## Arrivals

Destatis, press release no. 184 of 1 Jun 2026 (final results): about **1.48 million** moves to
Germany in **2025** (c13). The exact figure in the Destatis table "Wanderungen zwischen Deutschland
und dem Ausland von 1950 bis 2025" is 1,479,944: 1,288,055 non-German and 191,890 German
citizens. The 2024 figure was 1,694,192. Zuzüge count registered moves, not people.

## Link check

All 65 visitor-facing URLs returned HTTP 200 with no redirect. They are 61 unique `source_url`s
and 18 `berlin` link URLs, 4 of which no fact cites. The method was curl -sL with a browser
User-Agent and a 30 s timeout (files `c-link-01` to `c-link-65`). No page was generic or an error
page. Today's copies contain all 149 part-a/part-b quotes. b14 and b34 contain `[…]`, and both
parts of each are on the page. b48 was corrected in part-b on 2 Dec 2026 ("bei der Bafin", as the
page writes it). The two rundfunkbeitrag PDFs are byte-identical to the morning copies.

## Failed or unused fetches (logged in index.txt)

- `c-vpg-br-termine`: 404.
- `c-vpg-rechtbund-suche`: 403 from the cookie probe. It worked with a cookie jar.
- `c-bc-bamf`: 404, a guessed URL.
- `c-bc-miig`: the make-it-in-germany Radware page.
- `c-bc-bmi-suche`, `c-sf-bmi-suche`: 400 from the cookie check.
- `c-bc-bmi-suche2`: 404.
- `c-rb-kef-home`: 404.
- `c-rb-bverfg-pm`: connection reset.
- `c-rb-bverfg-suche`: 404.
- `c-rb-bverfg-pm-suche`: form error.
- `c-rb-rlp-kef25`: first try 000 with a malformed URL; the retry returned 200.

The Bundesanzeiger search pages (`c-*-banz-suche*`) are session pages: they are evidence, but
they cannot be linked.

## Re-check before the judging window (11-18 Jan 2027)

1. recht.bund.de: Sozialversicherungsrechengrößen-Verordnung 2027 promulgated? Cite the BGBl. entry.
2. Bundesanzeiger / Berlin page 324659: the BMI's 2027 Blue Card minimum salaries (due by
   31 Dec 2026).
3. rundfunkbeitrag.de: is the fee still EUR 18.36 in January 2027?
