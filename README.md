# Ankommen

**Your first weeks in Germany, in the right order.**

[Live site](https://ankommen-desk.pages.dev/) · [Demo video (1:26)](https://youtu.be/vcjnp-z1vRQ) · [For agent builders](#reuse-it) · [Add a city](docs/add-a-city.md)

![The Ankommen arrival desk: the visitor's situation, the chat, and a queue board of their next steps](docs/readme/desk.png)

Registering your address unlocks your tax ID, which your employer needs. A residence permit needs German health insurance and proof of your address, ideally your registration. The bank, the insurer and the immigration office each explain only their own step, in German. **Ankommen** is an [open agentic website](https://github.com/cognizant-ai-labs/agentic-web) that sits between them:

- The **arrival desk** puts a newcomer's steps in order and counts their deadlines from their own dates.
- It asks each **office site's** agent what to bring, after the visitor approves each one, and answers in the visitor's own language.
- Requests to the office sites are designed to carry only the situation category (EU, Swiss or non-EU citizen, main activity and city), and the page stops any that contain the visitor's private details.

It is an unofficial guide for Berlin and federal rules. Every fact quotes an official source that was fetched and saved during research. Each office has the final word. It is not legal advice.

## What is in it

Five static sites, each on its own origin, all following the [Minimum Viable Specification for a Worldwide Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (MVP Profile 0.3):

| Site | Network | What it does |
| --- | --- | --- |
| [Arrival desk](https://ankommen-desk.pages.dev/) | `arrival_desk` | Two agents: the front agent (situation, plan, office hand-offs) and `letter_writer` (German letters from private details). Site actions: `get_situation`, `set_situation`, `get_plan`, `mark_step_done`, `get_private_details`. |
| [Registration guide](https://ankommen-registration.pages.dev/) | `registration_desk` | Anmeldung: deadline, documents, cost, Berlin process. |
| [Health insurance guide](https://ankommen-insurance.pages.dev/) | `insurance_desk` | Krankenversicherung for employees, students and the self-employed. |
| [Bank account guide](https://ankommen-bank.pages.dev/) | `bank_desk` | The legal right to a Basiskonto, what a bank may ask for. |
| [Residence permit guide](https://ankommen-permit.pages.dev/) | `permit_desk` | Aufenthaltstitel for non-EU citizens: employment, Blue Card and study. |

Each office site shares one read, `get_requirements(step, group, activity)`, through its action bridge with every site (`callerOrigins: ["*"]`). It returns only public, cited facts for a situation category, never anything about a person. Any other agentic site can ask it too, for example a relocation service, an employer's onboarding page or a university's international office. Each office page shows how.

The desk also works without a model:
- the form builds the plan
- ticked steps stay in the visitor's browser
- open deadlines export to a calendar file with reminders
- "Clear my details" forgets the situation, ticked steps, private details, the chat and the request log

## How it works

```mermaid
flowchart LR
  subgraph Browser["Visitor's browser"]
    Desk["Arrival desk page<br/>plan engine · egress guard · outbox"]
    Agents["Desk agents and each office's agent network<br/>(run here, on the visitor's model)"]
  end
  LLM[("Visitor's AI provider<br/>their own key")]
  Offices["Office sites<br/>agent-manifest.json · network JSON · action bridge"]
  Desk --> Agents
  Agents -- "model calls" --> LLM
  Desk -- "consent card, then request text only" --> Agents
  Agents -- "fetch public files · get_requirements in a hidden frame" --> Offices
```

- **Code decides, the model explains.** The order, the deadlines and the document lists are deterministic (`src/shared/plan.js`, `src/shared/requirements.js`), so a small model still gives correct dates. The model turns "I'm a nurse from the Philippines, moving on 1 February" into form fields, picks which office to ask, and answers in the visitor's language.
- **Offices stay independent.** Each office site publishes and maintains its own facts and network. The desk only knows the order of the steps.
- **Privacy is checked by the page, not trusted to the model.**
  - Partner networks receive only the request text, never chat history or `sly_data` (runtime).
  - The desk adds an **egress guard** (`src/shared/egress-guard.js`) that runs in the page before every consent card, through `ConsentGuard.wrap` (`src/shared/consent-guard.js`). A request containing the name or street address typed into the private box, an email, a phone number or an IBAN is stopped before any card or contact.
  - Details typed straight into the chat are not checked against the box, and names in other scripts are matched only as written.
  - The "What left this page" panel shows every request word for word, whether it was allowed, declined or blocked, and whether the office agent answered.
- **A strict Content-Security-Policy** (spec section 4, "Threat boundary"):
  - scripts come only from the site itself, with Trusted Types enforced through the runtime's own policy
  - frames go only to the partner sites' action bridges
  - pages cannot be framed by others, except the bridge, which every caller frames
  - fonts are self-hosted, so the pages make no third-party requests except to the visitor's chosen AI provider and the partner sites

## Spec conformance (MVP section 6)

| MVP interoperability check | How Ankommen shows it |
| --- | --- |
| Publish a two-agent HOCON network and manifest from an HTTPS host | `arrival_desk` has `arrival_desk_assistant` and `letter_writer`. Each site publishes `agent-manifest.json`, `<network>.network.json` and `links.json`, with CORS on the public files (`_headers`) |
| Run with the site's default router; BYOK path | Each manifest publishes hosted Otari as the default router, and the runtime's settings panel offers BYOK, Otari and OpenRouter connect. Live runs used the BYOK path with DeepSeek (`deepseek-flash`) and free OpenRouter models. The Otari default was not run, since it also needs a visitor key |
| Call an internal agent and a grounded capability | `letter_writer`; registered site actions on the desk; `get_requirements` on every office |
| Load an exact named network from a second origin after approval | The desk calls `registration_desk`, `insurance_desk`, `bank_desk` and `permit_desk` on four other origins, each after a consent card |
| The second site never receives the user key or changes the router | Live runs record every browser request to an office origin: none carried an `Authorization` header or a cookie (`tests/e2e/live-run.mjs`) |
| Private context absent at the peer unless allowed | The desk passes no `sly_data` to peers, and the runtime gives partner networks only the request text. Separately, and beyond the spec, the egress guard stops requests whose text contains the visitor's private-box details |
| Stop invalid networks, cycles, over-budget requests and denied origins | Enforced by the vendored runtime (4 partner calls per message, 1 per partner, 24 agent calls, 90 s; validation before any model call), with `peer_policy.mode: "closed"` and an explicit `allowed_peers` list. `tests/e2e/runtime-limits.mjs` shows each on screen, with the runtime's in-browser mock model and no key: a network that names a missing tool is refused at load; a partner outside `allowed_peers` is refused and receives no request; a fifth partner in one message is skipped; an office that lists the desk cannot call back into the chain ([screenshots](docs/readme/limits/)) |

## Run it

Node.js 22 or newer.

```shell
npm install              # dev dependency: playwright-core, for the browser checks
npm run data             # research -> data/offices/*.json and data/desk.json
npm run build            # dist/<site>/ for local origins (127.0.0.1 and localhost)
npm test                 # unit and site tests, including the skill's build check
npm run serve            # serves all five sites; open http://127.0.0.1:8080/
```

Browser checks use the system Chrome. Run them with the sites served; they apply each site's `_headers`, so they run under the production Content-Security-Policy:

```shell
node tests/e2e/ui-check.mjs        # keyless check of the desk: plan, calendar, guard, reset
node tests/e2e/screens.mjs         # desktop and phone screenshots of all five sites
node tests/e2e/runtime-limits.mjs  # the runtime refusing an invalid network, a denied origin, a fifth partner and a cycle (mock model, no key)
DEEPSEEK_API_KEY=... node tests/e2e/live-run.mjs --logs <dir> --message "..."   # live run with a real model
```

For production, set the HTTPS origins in `config/sites.json` and run `node scripts/deploy.mjs` (Cloudflare Pages). Each `dist/<site>/` folder is a complete static site with its `_headers` file.

## Data and sources

- **Researched facts:** `data/research/part-*.json`. Each fact has an English claim, a short German quote, the source URL and the date checked.
- **Source pages:** saved during research and listed in `data/research/src-pages/index.txt` with HTTP status, fetch time and SHA-256. The repository keeps this index, not copies of the pages, which belong to their publishers. Early commits in the history also hold copies of four official documents: the broadcasting-fee state treaty, the fee service's exemption leaflet, a Bundesrat printed paper and a Federal Gazette notice.
- **Curation:** `scripts/curation.mjs` decides only who each line applies to and the desk's due-date rules, each tied to a fact id.
- **Checks:** `tests/site/sites.test.mjs` fails when a cited source was not fetched with HTTP 200.

Known gaps are listed in the research files under `unverified`. They include health insurance contribution rates and how EU home-country insurance counts. Several values change on 1 January 2027: the insurance income limit, Blue Card salaries and student funds. The data says which year each value is for.

## Reuse it

Three parts work on their own in any site built on the open agentic web runtime:

- **A consent guard that cannot be bypassed** (`src/shared/consent-guard.js`, `src/shared/egress-guard.js`).
  - The problem: in the reference runtime, once a visitor picks "Always allow", the engine stops calling `onConsent` for that host. A privacy check placed in that hook then silently stops running.
  - The fix: `ConsentGuard.wrap` keeps "Always allow" itself and returns plain "allow". The check then runs on every request, while the card still shows once per host:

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
- **An office template** (`src/office/`). Give it a cited JSON dataset (`data/README.md`) and it becomes an agentic site: a page, a one-agent network, and a `get_requirements` read shared with every site through the action bridge. Every answer carries its sources. See [Add a city](docs/add-a-city.md).
- **A deadline planner** (`src/shared/plan.js`) with calendar export (`src/shared/calendar.js`). It orders steps by their dependencies and works out legal due dates from a person's own dates, including calendar months. A prerequisite never shows a later deadline than the step that needs it. It is pure and has no dependencies.

## Layout

```text
config/sites.json        the five sites, their networks and origins (local and prod)
src/desk/                arrival desk page, actions, network template
src/office/              one template for all office sites
src/shared/              plan engine, requirements, guards, calendar, views, styles, fonts
data/                    research (cited facts), curated site data, formats (data/README.md)
scripts/                 curate, build, serve-all, deploy, og (preview images)
video/                   demo video: capture, narration, cards, assembly
vendor/agentify-website/ the agentic-web repo's agentify-website skill (runtime, build and check scripts), Apache-2.0, unchanged
tests/                   unit, site and browser checks
```

## Limits

- Berlin is the only city covered; other cities' offices differ.
- Free models are often busy. The free OpenRouter models were rate-limited (HTTP 429) much of the time we tested them; the chat then explains what to do.
- The runtime is the agentic-web repository's browser runtime, copied unchanged. When a visitor uses a BYOK router, it probes `<router>/agent-manifest.json` once (no key sent), which shows as an error in the console.
- The skill requires manifests to name `bridge/action-bridge.html`. Cloudflare Pages answers that path with a redirect (308) to `bridge/action-bridge`, which browsers follow; `check_partner` notes it.
- A model can still misread a fact, and small or free models sometimes add details their sources do not support (in testing, a free model listed photos for the residence permit, which the Berlin page does not ask for). Every answer names its source, the plan's dates come from code, and the plan and office pages are the reference.

## How it was made

Victor Solano designed and directed Ankommen. It was built with AI coding agents (Claude Code), which wrote the code and gathered the primary sources under his direction. The demo video's narration is an AI clone of his voice (ElevenLabs), disclosed in the video. The agents in the product run on each visitor's own AI provider and key.

## Licence

- **Ankommen's own code:** Apache-2.0 (`LICENSE`).
- **Vendored runtime and skill:** Apache-2.0 by Cognizant AI Lab (`vendor/agentify-website/LICENSE`).
- **Fonts:** SIL Open Font License (`src/shared/fonts/`).
- **Quoted law texts and official pages:** these remain the work of their publishers and are quoted for reference.
