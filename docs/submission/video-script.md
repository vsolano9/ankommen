# Demo video: Ankommen (1:29)

Published 2 December 2026: https://youtu.be/KJMnNqEnoFU (public on @TheChosenVictor, AI-altered content label: Yes).

It is one real session on the live sites with a real model (DeepSeek, on Victor's own key), sped up where the model was working. The narration is an AI clone of Victor Solano's own voice (ElevenLabs, made from his recordings), disclosed on the title card, the end card and in the YouTube description.

## How it is made

- `video/capture.mjs` records the production desk and one office site in headless Chrome (CDP screencast, 1920x1080) and marks each story beat.
- `video/narration.json` holds the eight lines; each plays over the footage between two marks.
- `video/cards.mjs` renders the title and end cards.
- `video/assemble.py` cuts the beats, speeds up long waits, holds a frame when footage is short, and burns in captions timed from faster-whisper word timestamps of the exact takes.
- To use Victor's own recorded voice instead, put WAV takes at `<work>/vo/<id>.wav` and run `assemble.py` again.

## Shot list

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00 | Title card: what Ankommen is, and the disclosure of the AI voice clone | — |
| 0:04 | Desk hero with the queue board, then a slow scroll down to the desk | “Everyone who moves to Germany learns this the hard way. Registering your address unlocks your tax ID, and a residence permit needs health insurance and proof of your address. Each office explains only its own step. Ankommen is the desk in between.” |
| 0:18 | Typing the move into the chat in plain words | “I describe my move in my own words: a nurse from the Philippines, moving to Berlin on the first of February.” |
| 0:24 | The form fills itself (situation, dates); the desk reads the plan | “The desk fills in the form for me. The model never computes a deadline. The order and the deadlines come from code and cited law, so even a small model gets them right.” |
| 0:34 | Consent card for the registration guide, on another origin; Allow | “For what to bring, the desk asks the registration office's own agent site, on another origin. I approve it first. Its agent runs in my browser, on my key. The office never sees the key.” |
| 0:45 | The plan as numbered tickets with dates and sources; the calendar file; the “What left this page” panel | “Here is my plan: numbered tickets, with deadlines counted from my dates and a source for every rule, ready for my calendar. And this panel shows, word for word, what the desk handed to each office, and whether it answered: only the step, my situation and the city.” |
| 1:00 | Private box filled in; the privacy check stops a request with the name | “And the page itself, not the model, stops any request that contains the name or address from my private box, an email or an IBAN, before any card appears.” |
| 1:09 | The German letter to the landlord, dated and signed from the private box | “It also drafts the German letters I need, like asking my landlord for the move-in confirmation.” |
| 1:14 | The registration guide's own page, then its “For agent builders” box | “And every office site can be called by any agentic site: an employer, a university, a relocation service. Ankommen. Built with AI coding agents under my direction.” |
| 1:25 | End card: links, credits and disclosure | — |
