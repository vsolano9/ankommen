# Devpost submission draft: Ankommen

Status: draft for Victor. Fill in the two [placeholders], check the links, then paste into the Devpost form.

- **Project name:** Ankommen
- **Tagline (one line):** Your first weeks in Germany in the right order: an arrival desk that asks each office's agent site what you need, without sending your personal details.
- **Site URL:** https://ankommen-desk.pages.dev/
- **Video (YouTube, 1:28):** https://youtu.be/OW_P0O28wxM. It is a real session on the live site with a real model. Narration is an AI voice clone of Victor's own voice (ElevenLabs), disclosed on the title card, the end card and in the description; the organisers' Q&A says a voiceover tool is fine.
- **Repository:** https://github.com/vsolano9/ankommen
- **Built with:** JavaScript, HTML, CSS, Neuro SAN HOCON, the agentic-web browser runtime, Cloudflare Pages, MCP-style site actions, Playwright

## Inspiration

I live in Germany. Every newcomer here learns the same lesson the hard way. Registering your address unlocks your tax ID, which your employer needs. Your residence permit needs that registration and German health insurance first. The registration office, the Krankenkasse, the bank and the immigration office each publish good information, but only about their own step, in German, and with deadlines that start from different dates. The hard part is between the sites. A plain website cannot answer "what do I do next, given my situation?". A set of agentic websites can.

## What it does

Ankommen is five open agentic websites, each on its own origin:

- **The arrival desk** (https://ankommen-desk.pages.dev/), for EU, Swiss and non-EU newcomers. You describe your move in any language ("I'm a nurse from the Philippines, I move in on 1 February and start on the 15th, my visa ends 30 April"). The desk fills in the form, then builds your plan. The plan is a numbered ticket for each step, in the order the steps depend on each other, with due dates counted from your own dates. For what to bring, it asks the right office's agent site, and you approve each one on a card first. It drafts German letters, for example asking your landlord for the Wohnungsgeberbestätigung, from a private box. The page blocks any request to an office site that contains those details.
- **Four office sites:** registration (Anmeldung), health insurance, bank account (the legal right to a Basiskonto) and residence permit (employment, Blue Card, study). Each publishes its own agent network and shares one read, `get_requirements`, with every site on the web. Any relocation service, employer or university's agentic site can ask them too.

Every deadline, fee and document cites an official source (law texts on gesetze-im-internet.de, service.berlin.de, the Berlin immigration office, BZSt, BaFin, rundfunkbeitrag.de). The research saved 149 facts, each with a German quote checked against the saved page.

## How we built it

- **Spec-native.** Each site publishes `agent-manifest.json`, a resolved Neuro SAN network, `links.json`, CORS on the public files, and an action bridge, using the agentic-web repository's browser runtime unchanged. Partner networks run in the visitor's browser on the visitor's own key; office servers never see it. In production runs the browser sent 31 requests to an office origin with no Authorization header and no cookie.
- **Code decides, the model explains.** The step order, the due dates (including calendar months) and the document lists are deterministic JavaScript, so a small model still gives correct dates. The model handles language, intake and hand-offs.
- **Privacy checked by the page, not trusted to the model.** Partner networks get only the request text, never chat history or private context. On top of that, the desk runs an egress guard before every consent card: a request containing the name or address from your private box, an email, a phone number or an IBAN is stopped before anything is sent. The "What left this page" panel shows every request word for word, and whether it was allowed, declined or blocked.
- **A two-agent desk network:** the front agent plus a `letter_writer` specialist.
- **Tests:** 28 unit and site tests. They check that every situation gets a cited answer, that every cited source was fetched with HTTP 200, and that every network passes the skill's build check. A keyless browser check covers the plan, done marks and the privacy check. Live runs with a real model covered a two-office plan, a declined card, a privacy refusal, a Spanish multi-turn conversation and a German letter, locally and in production.

I built Ankommen with AI coding agents (Claude Code) under my direction. They wrote the code and gathered the primary sources, and I designed the product and made the calls.

## Tools we built and shared

- **ConsentGuard.** In the reference runtime, once a visitor chooses "Always allow", the engine stops calling `onConsent` for that host, so a privacy check placed there silently stops running. `ConsentGuard.wrap` keeps "Always allow" itself, so a site's check runs on every request while the visitor still sees one card per host. It is drop-in for any site on the runtime, with tests.
- **EgressGuard:** a small, dependency-free check for private values in outgoing requests.
- **Office template:** turns a cited JSON dataset into an agentic site whose answers carry their sources.
- **Deadline planner:** orders dependent steps and works out legal due dates from a person's dates.

## Challenges

- The interesting part was what *not* to give the model. Early versions let the model work out dates. Now it never does, and the plan states where each date comes from.
- Official sources disagree in small ways. For example, the Berlin immigration office's pages give 6 weeks, 8 weeks and 4 months as the earliest time to apply. We quote the safe common reading and link all of them.
- The runtime's "Always allow" behaviour bypassed our first privacy check, which led to ConsentGuard.

## What's next

More cities (each city's offices as their own agent sites), more steps (Elterngeld, driving licence exchange), and office sites run by the people who know the rules best: migrant advice centres, universities and employers.

## Judging criteria, briefly

- **Technological implementation:** five conforming sites, a two-agent network, cross-origin partner calls after consent, BYOK, and deterministic actions with tests and live evidence.
- **Design:** one product experience. Numbered waiting tickets (the Bürgeramt's own metaphor), an outbox that shows every request, and the same rules on the page and in the chat.
- **Potential impact:** every person who moves to Germany faces this order-of-operations problem, usually in a language that is not theirs. The office sites can be called by any other agentic site, so the same facts can serve a relocation service, an employer or a university. [Optional: add an official figure for annual arrivals, with its source.]
- **Quality of the idea:** agents as the glue between authorities' websites, where a plain site cannot help, with privacy enforced by the page rather than by the model.

## Screenshots

Captured from production in `docs/submission/screens/` (desk desktop, desk phone, an office page, the outbox with a blocked request, the consent card).
