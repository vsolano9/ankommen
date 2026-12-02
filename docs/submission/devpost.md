# Devpost submission: Ankommen

Status: ready for Victor to paste into the Devpost form. All links are live.

- **Project name:** Ankommen
- **Tagline:** Your first weeks in Germany, in the right order. An arrival desk that asks each office's agent site what you need, designed to keep your personal details on the page.
- **Site URL:** https://ankommen-desk.pages.dev/
- **Video (YouTube, 1:26):** https://youtu.be/vcjnp-z1vRQ
  - A real session on the live site with a real model.
  - The narration is an AI voice clone of Victor's own voice (ElevenLabs), disclosed on the title card, the end card and in the description. The organisers' Q&A says a voiceover tool is fine.
- **Repository:** https://github.com/vsolano9/ankommen (Apache-2.0)
- **Built with:** JavaScript, HTML, CSS, Neuro SAN HOCON, the agentic-web browser runtime, Cloudflare Pages, Playwright, Node.js
- **Thumbnail:** `docs/submission/thumbnail.png` (1200x800)
- **Screenshots:** `docs/submission/stills/01-desk.png` … `05-for-agent-builders.png` (1500x1000)

## Inspiration

I live in Germany. Germany registered about 1.48 million moves from abroad in 2025 (Destatis), and every newcomer learns the same lesson the hard way. Registering your address unlocks your tax ID, which your employer needs. Your residence permit needs German health insurance and proof of your address, ideally that registration.

The registration office, the Krankenkasse, the bank and the immigration office each publish good information, but only about their own step, in German, and with deadlines that start from different dates. The hard part is between the sites. A plain website cannot answer "what do I do next, given my situation?" A set of agentic websites can.

## What it does

Ankommen is five open agentic websites, each on its own origin.

**The arrival desk** (https://ankommen-desk.pages.dev/), for EU, Swiss and non-EU newcomers:

- You describe your move in any language, for example "I'm a nurse from the Philippines, I move in on 1 February and start on the 15th, my visa ends 30 April". The desk fills in the form.
- It builds your plan as numbered tickets, like the Bürgeramt's own queue, in the order the steps depend on each other. Each ticket has a due date counted from your dates and a source for every rule.
- A queue board at the top shows your next steps.
- For what to bring, it asks that step's office agent site. You approve each office on a consent card first.
- It drafts German letters, such as asking your landlord for the Wohnungsgeberbestätigung, from a private box. The page blocks any request to an office site that contains those details.
- Without a model, it still works:
  - the form builds the plan
  - you can tick steps done
  - "Add deadlines to my calendar" exports the open deadlines as a calendar file with reminders
  - "Clear my details" forgets your details, the chat and the request log

**Four office sites:** registration (Anmeldung), health insurance, bank account (the legal right to a Basiskonto) and residence permit (employment, EU Blue Card, study).

- Each publishes its own agent network.
- Each shares one read, `get_requirements`, with every site on the web, and shows other agent builders how to call it. Any relocation service, employer or university's agentic site can use them.
- Each shows its step at a glance: deadline, cost and where to go, all filtered to your situation.

**Sources:** every deadline, fee and document cites an official source (law texts on gesetze-im-internet.de, service.berlin.de, the Berlin immigration office, BZSt, BaFin, rundfunkbeitrag.de, the Bundesrat). The research saved 163 facts, each with a German quote checked against the saved page.

## How we built it

- **Spec-native.**
  - Each site publishes `agent-manifest.json`, a resolved Neuro SAN network, `links.json`, CORS on the public files, and an action bridge, using the agentic-web repository's browser runtime unchanged.
  - Partner networks run in the visitor's browser on the visitor's own key. In production runs, the browser sent over 30 requests to an office origin, and none carried an Authorization header or a cookie.
- **Code decides, the model explains.** The step order, the due dates (including calendar months, and a prerequisite never due after the step that needs it) and the document lists are deterministic JavaScript. Even a small model gives correct dates. The model handles language, intake and hand-offs.
- **Privacy checked by the page, not trusted to the model.**
  - Partner networks get only the request text, never chat history or private context.
  - The desk also runs an egress guard before every consent card. A request containing the name or address from your private box, an email, a phone number or an IBAN is stopped before anything is sent.
  - The guard survives the runtime's "Always allow", which otherwise skips the consent hook (our ConsentGuard).
  - The "What left this page" panel shows every request word for word, and whether the office agent answered.
- **A strict Content-Security-Policy**, as the spec's threat-boundary section advises for sites that hold a visitor's key:
  - scripts only from the site, with Trusted Types enforced
  - frames only to the partner bridges
  - self-hosted fonts and no third-party requests besides the visitor's own AI provider
- **A two-agent desk network:** the front agent plus a `letter_writer` specialist.
- **Tests:**
  - 41 unit and site tests (CI on GitHub). They check that every situation gets a cited answer, that every cited source was fetched with HTTP 200, that every page script parses, and that every network passes the skill's build check.
  - Browser checks run under the production policy: plan, calendar export, privacy check, reset, and all five pages at desktop and phone width.
  - A keyless test shows the runtime's limits on screen with its in-browser mock model: an invalid network refused at load, a partner outside `allowed_peers` refused and never contacted, a fifth partner in one message skipped, and a call cycle stopped.
  - Every deploy goes to a staging copy first, is checked in a browser there, and only then reaches production, where it is checked again.
  - Live runs with real models covered multi-office plans, a declined card, a privacy refusal, a Spanish conversation over two messages, a German letter, a Swiss self-employed case, and provider errors.
  - Models used: DeepSeek, plus free OpenRouter models.
- **Freshness:** values that change on 1 January 2027 are tracked. The 2027 health-insurance income limit (Bundesrat, 20 November 2026) is already shown, and a refresh before judging is scheduled.

I built Ankommen with AI coding agents (Claude Code) under my direction. They wrote the code and gathered the primary sources, and I designed the product and made the calls.

## Tools we built and shared

- **ConsentGuard.** In the reference runtime, once a visitor chooses "Always allow", the engine stops calling `onConsent` for that host, so a privacy check placed there silently stops running. `ConsentGuard.wrap` keeps a site's check running on every request, while the visitor still sees one card per host. I also added this real-world case to the upstream pull request that fixes it (#99).
- **EgressGuard:** a small, dependency-free check for private values in outgoing requests.
- **Office template:** turns a cited JSON dataset into an agentic site whose answers carry their sources. The repo has a guide for adding a city.
- **Deadline planner and calendar export:** order dependent steps, work out legal due dates, and export them as a calendar file with reminders.
- **The five office and desk networks,** submitted to the agentic-web repository's list of agentic websites for other entrants to call (PR #138).

## Challenges

- **What not to give the model.** Early versions let the model work out dates. Now it never does, and the plan states where each date comes from. Small models also added tips of their own, so the desk now asks the office for documents instead of listing them.
- **Disagreeing sources.** The Berlin immigration office's pages give 6 weeks, 8 weeks and 4 months as the earliest time to apply. We quote the safe common reading and link all of them.
- **Advice is not a rule.** The immigration office asks you to register your address first "if possible" and accepts a tenancy agreement with the landlord's confirmation instead. The plan keeps registration first only as a preference and never moves a deadline for it.
- **The consent bypass.** The runtime's "Always allow" bypassed our first privacy check, which led to ConsentGuard.
- **Busy free models.** Free models are often rate-limited. The chat now explains what to do when a provider says it is busy or rejects a key.

## What's next

- More cities, each city's offices as their own agent sites.
- More steps: Elterngeld, driving licence exchange.
- Office sites run by the people who know the rules best: migrant advice centres, universities and employers.

## Judging criteria, briefly

- **Technological implementation:**
  - five conforming sites and a two-agent network
  - cross-origin partner calls after consent, and BYOK
  - deterministic actions with tests and live evidence
  - a strict CSP with Trusted Types
- **Design:**
  - one product: numbered waiting tickets (the Bürgeramt's own metaphor) and a queue board
  - an outbox that shows every request and whether it was answered
  - calendar export, and the same rules on the page and in the chat
- **Potential impact:** Germany registered about 1.48 million moves from abroad in 2025 (Destatis). The newcomers among them face this order-of-operations problem, usually in a language that is not theirs. The office sites can be called by any other agentic site, so the same cited facts can serve a relocation service, an employer or a university.
- **Quality of the idea:** agents as the glue between authorities' websites, where a plain site cannot help, with privacy enforced by the page rather than by the model.
