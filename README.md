# Ankommen

Your first weeks in Germany, in the right order.

Registering your address unlocks your tax ID, which your employer needs. A residence permit needs registration and health insurance first. The bank, the insurer and the immigration office each explain only their own step. **Ankommen** is an [open agentic website](https://github.com/cognizant-ai-labs/agentic-web) that sits between them: the **arrival desk** puts a newcomer's steps in order, counts their deadlines from their own dates, and asks each **office site's** agent what to bring, in the newcomer's own language. Requests to the office sites carry only the situation category: EU, Swiss or non-EU citizen, main activity and city.

It is an unofficial guide for Berlin and federal rules. Every fact quotes an official source that was fetched and saved during research. Each office has the final word. It is not legal advice.

## What is in it

Five static sites, each on its own origin, all following the [Minimum Viable Specification for a Worldwide Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (MVP Profile 0.3):

| Site | Network | What it does |
| --- | --- | --- |
| Arrival desk | `arrival_desk` | Two agents: the front agent (situation, plan, office hand-offs) and `letter_writer` (German letters from private details). Site actions: `get_situation`, `set_situation`, `get_plan`, `mark_step_done`, `get_private_details`. |
| Registration guide | `registration_desk` | Anmeldung: deadline, documents, cost, Berlin process. |
| Health insurance guide | `insurance_desk` | Krankenversicherung for employees, students and the self-employed. |
| Bank account guide | `bank_desk` | The legal right to a Basiskonto, what a bank may ask for. |
| Residence permit guide | `permit_desk` | Aufenthaltstitel for non-EU citizens: employment, Blue Card and study. |

Each office site shares one read, `get_requirements(step, group, activity)`, through its action bridge with every site (`callerOrigins: ["*"]`). It returns only public, cited facts for a situation category, never anything about a person. So any other agentic site can ask it too, for example a relocation service, an employer's onboarding page or a university's international office.

## Why agents

A plain website cannot answer "what do I do next, given my situation?" when the answer is spread over five authorities. Here:

- **Code decides, the model explains.** The order, the deadlines and the document lists are deterministic (`src/shared/plan.js`, `src/shared/requirements.js`), so a small model still gives correct dates. The model turns "I'm a nurse from the Philippines, moving on 1 February" into form fields, picks which office to ask, and answers in the visitor's language.
- **Offices stay independent.** Each office site publishes and maintains its own facts and network. The desk only knows the order of the steps.
- **Privacy is checked by the page, not trusted to the model.** Partner networks receive only the request text, never chat history or `sly_data` (runtime). The desk adds an **egress guard** (`src/shared/egress-guard.js`) that runs in the page before every consent card. A request containing the name or street address typed into the private box, an email, a phone number or an IBAN is stopped before any card or contact. Details typed straight into the chat are not checked against the box, and names in other scripts are matched only as written. The "What left this page" panel shows every request word for word, with whether it was allowed, declined or blocked.

## Spec conformance (MVP section 6)

| MVP interoperability check | How Ankommen shows it |
| --- | --- |
| Publish a two-agent HOCON network and manifest from an HTTPS host | `arrival_desk` has `arrival_desk_assistant` and `letter_writer`; each site publishes `agent-manifest.json`, `<network>.network.json`, `links.json` with CORS on the public files (`_headers`) |
| Run with the site's default router; BYOK path | Each manifest publishes hosted Otari as the default router, and the runtime's settings panel offers BYOK, Otari and OpenRouter connect. Our live runs used the BYOK path (DeepSeek, `deepseek-flash`); the Otari default was not run, since it also needs a visitor key |
| Call an internal agent and a grounded capability | `letter_writer`; registered site actions on the desk; `get_requirements` on every office |
| Load an exact named network from a second origin after approval | The desk calls `registration_desk`, `insurance_desk`, `bank_desk` and `permit_desk` on four other origins, each after a consent card |
| The second site never receives the user key or changes the router | Verified in the live runs: office servers logged no `Authorization` header and no cookies (`tests/e2e/live-run.mjs`) |
| Private context absent at the peer unless allowed | The desk passes no `sly_data` to peers, and the runtime gives partner networks only the request text. Separately, and beyond the spec, the egress guard stops requests whose text contains the visitor's private-box details |
| Stop invalid networks, cycles, over-budget requests and denied origins | Enforced by the vendored runtime (4 partner calls per message, 1 per partner, 24 agent calls, 90 s; validation before any model call), with `peer_policy.mode: "closed"` and an explicit `allowed_peers` list. Our tests do not show these errors on screen |

## Run it

Node.js 22 or newer.

```shell
npm install              # dev dependency: playwright-core, for the browser checks
npm run data             # research -> data/offices/*.json and data/desk.json
npm run build            # dist/<site>/ for local origins (127.0.0.1, localhost, [::1])
npm test                 # unit and site tests, including the skill's build check
npm run serve            # serves all five sites; open http://127.0.0.1:8080/
node tests/e2e/ui-check.mjs        # keyless browser check of the desk
node tests/e2e/screens.mjs         # desktop and phone screenshots, overflow check
DEEPSEEK_API_KEY=... node tests/e2e/live-run.mjs --logs <dir> --message "..."   # live run with a real model
```

For production, set the HTTPS origins in `config/sites.json` and run `npm run build:prod`. Each `dist/<site>/` folder is a complete static site with its `_headers` file (Cloudflare Pages format).

## Data and sources

`data/research/part-a.json` and `part-b.json` hold the researched facts: each has an English claim, a short German quote, the source URL and the date checked. The raw pages were saved during research and are listed in `data/research/src-pages/index.txt` with HTTP status, fetch time and SHA-256. The pages themselves stay out of this repository, since they belong to their publishers. `scripts/curation.mjs` decides only who each line applies to and the desk's due-date rules, each tied to a fact id. `tests/site/sites.test.mjs` fails when a cited source was not fetched with HTTP 200.

Known gaps are listed in the research files under `unverified`. They include health insurance contribution rates, how EU home-country insurance counts, and the 2027 insurance income limit (planned, not final).

## Reuse it

Three parts work on their own in any site built on the open agentic web runtime:

- **A consent guard that cannot be bypassed** (`src/shared/consent-guard.js`, `src/shared/egress-guard.js`). In the reference runtime, once a visitor picks "Always allow", the engine stops calling `onConsent` for that host. A privacy check placed in that hook then silently stops running. `ConsentGuard.wrap` keeps "Always allow" itself and returns plain "allow", so the check runs on every request while the card still shows once per host:

  ```js
  import { ConsentGuard } from "./consent-guard.js";
  import { EgressGuard } from "./egress-guard.js";
  engine.onConsent = ConsentGuard.wrap(engine.onConsent, {
    check: (info) => {
      const result = EgressGuard.check(info.requestText, [{ label: "your name", value: nameField.value, words: true }]);
      return result.ok ? null : `contains ${result.matched.join(" and ")}`;
    },
    log: (entry) => outbox.push(entry), // allowed, declined or blocked, with the exact request
  });
  ```

  Tested in `tests/unit/consent-guard.test.mjs` and `tests/unit/guard.test.mjs`.
- **An office template** (`src/office/`). Give it a cited JSON dataset (`data/README.md`) and it becomes an agentic site: a page, a one-agent network, and a `get_requirements` read shared with every site through the action bridge. Every answer carries its sources.
- **A deadline planner** (`src/shared/plan.js`). It orders steps by their dependencies and works out legal due dates from a person's own dates, including calendar months. It is pure and has no dependencies.

## Layout

```text
config/sites.json        the five sites, their networks and origins (local and prod)
src/desk/                arrival desk page, actions, network template
src/office/              one template for all office sites
src/shared/              plan engine, requirements filter, egress guard, views, styles
scripts/                 curate (research -> data), build, serve-all
vendor/agentify-website/ the agentic-web repo's agentify-website skill (runtime, build and check scripts), Apache-2.0, unchanged
tests/                   unit, site and browser checks
```

## Limits

- Berlin is the only city covered; other cities' offices differ.
- The runtime is the agentic-web repository's browser runtime, copied unchanged. When a visitor uses a BYOK router, it probes `<router>/agent-manifest.json` once (no key sent), which shows as a 404 or 401 in the console.
- A model can still misread a fact. Every answer names its source, and the plan's dates come from code, not the model.

## How it was made

Victor Solano designed and directed Ankommen. It was built with AI coding agents (Claude Code), which wrote the code and gathered the primary sources under his direction. The agents in the product run on each visitor's own AI provider and key.

## Licence

Ankommen's own code is Apache-2.0 (`LICENSE`). The vendored runtime and skill are Apache-2.0 by Cognizant AI Lab (`vendor/agentify-website/LICENSE`). Quoted law texts and official pages remain the work of their publishers and are quoted for reference.
