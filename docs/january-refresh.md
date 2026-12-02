# January data refresh (before judging, 11–18 January 2027)

Some values the sites show change on 1 January. Re-check them against official pages,
update the data with citations, and redeploy before the judging week.

Scheduled: a T3 task starts this refresh on 4 January 2027 at 08:00 UTC.

## Values to re-check

| Value | Where it shows | 2026 value in the data | Official sources to read |
| --- | --- | --- | --- |
| Versicherungspflichtgrenze (statutory health insurance income limit) | Insurance guide note (fact b6) | EUR 77,400 a year / EUR 6,450 a month | bundesgesundheitsministerium.de, bmas.de, Bundesgesetzblatt (Sozialversicherungsrechengrößen-Verordnung 2027) |
| EU Blue Card minimum gross salary, general and reduced | Permit guide note (fact b72) | EUR 4,225 / EUR 3,827.85 a month | berlin.de/einwanderung (Blue Card page), bmi.bund.de notice |
| Funds needed for a student residence permit | Permit guide note (fact b74) | EUR 992 a month | berlin.de/einwanderung (study permit page) |
| Rundfunkbeitrag | Desk plan, broadcasting fee (fact r1) | EUR 18.36 a month | rundfunkbeitrag.de |

`data/research/part-c.json` holds what was known on 2026-12-02:

- Versicherungspflichtgrenze 2027: EUR 84,150 a year, approved by the Bundesrat on 20 November 2026 (facts c1–c3), not yet in the Bundesgesetzblatt. The insurance guide already shows it. Check that it was promulgated.
- Blue Card 2027: not yet published. The BMI must publish it by 31 December 2026 (§ 18g(7) AufenthG, fact c4). Add the official values; do not use a derived figure.
- Student funds 2027: EUR 992 a month, final (fact c8). Already shown.
- Rundfunkbeitrag 2027: EUR 18.36 still applies. The KEF recommends EUR 18.64, but that was not enacted on 2 December (facts c10–c12). Check whether anything changed.

## Steps

1. Fetch each official page and save it under `data/research/src-pages/` with a line in
   `index.txt`, as the existing research does. Quote the German text exactly.
2. Add or update facts in a research part file. Keep the 2026 fact; add the 2027 fact
   with its own id.
3. In `scripts/curation.mjs`, change the note to cite the 2027 fact and name the year
   ("in 2027: ..."). Never state a planned value as final.
4. `npm run data`, `npm test`, then with `npm run serve` running:
   `node tests/e2e/ui-check.mjs` and `node tests/e2e/screens.mjs`.
5. `node scripts/deploy.mjs`, then `npm run build` to restore the local build.
6. Check production: `node tests/e2e/ui-check.mjs --prod`, and
   `check_partner.mjs` for every office from the desk origin.
7. Commit and push. Update `AGENTS.md` (Current state) with the date and what changed.
