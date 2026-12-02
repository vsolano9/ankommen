# Demo video: Ankommen (1:26)

Published 2 December 2026: https://youtu.be/mGSgoHaItro (public on @TheChosenVictor, AI-altered content label: Yes).

It is one real session on the live sites with a real model (DeepSeek, on Victor's own key), with the waits for the model shortened. The narration is an AI clone of Victor Solano's own voice (ElevenLabs, made from his recordings), disclosed on the title card, the end card and in the YouTube description.

## How it is made

- `video/capture.mjs` records the production desk and one office site in headless Chrome (CDP screencast, 1920x1080) and marks each story beat.
- `video/narration.json` holds the eight lines; each plays over the footage between two marks.
- `video/cards.mjs` renders the title and end cards.
- `video/assemble.py` cuts the beats, plays the consent card and the office's answer at normal speed, speeds up the waits, holds a frame when footage is short, and burns in captions aligned to faster-whisper words and started at each voice onset in the exact takes.
- To use Victor's own recorded voice instead, put WAV takes at `<work>/vo/<id>.wav` and run `assemble.py` again.

## Shot list

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00 | Title card: what Ankommen is; real session, waits shortened; the AI voice clone disclosed | — |
| 0:04 | Desk hero with the queue board, then a slow scroll down to the desk | “Many newcomers to Germany learn this the hard way. Registering your address unlocks your tax ID, and a residence permit needs health insurance and proof of your address. Each office explains only its own step. Ankommen is the desk in between.” |
| 0:16 | Typing the move into the chat in plain words | “Maria, a nurse from the Philippines, describes her move in her own words: moving to Berlin on the first of February.” |
| 0:23 | The form has filled itself (situation, dates); the desk reads the plan | “The desk fills in the form for her. The deadlines in her plan come from code and cited law, never from the model.” |
| 0:29 | Consent card for the registration guide, on another origin; Allow; the office's answer on what to bring | “For what to bring, the desk asks the registration office's own agent site, on another origin. She approves it first. Its agent runs in her browser, on her key. The office never sees the key.” |
| 0:41 | The plan as numbered tickets with dates and sources; the calendar file; the “What left this page” panel | “Here is her plan: numbered tickets, with deadlines counted from her dates and a source for every rule, ready for her calendar. And this panel shows, word for word, what the desk handed to each office, and whether it answered: only the step, her situation and the city.” |
| 0:57 | Private box filled in; the privacy check stops a request with the name | “And the page itself, not the model, stops any request that contains the name or address from her private box, an email or an IBAN, before any card appears.” |
| 1:06 | The German letter to the landlord, dated and signed from the private box | “It also drafts the German letters she needs, like asking her landlord for the move-in confirmation.” |
| 1:12 | The registration guide's own page, then its “For agent builders” box | “And every office site can be called by any agentic site: an employer, a university, a relocation service. Ankommen. Built with AI coding agents under my direction.” |
| 1:22 | End card: links, credits and disclosure | — |
