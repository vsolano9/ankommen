# Part A: Anmeldung, Steuer-ID, Rundfunkbeitrag (checked 2026-12-02)

Data: `part-a.json` (3 steps, 64 facts, 7 unverified items). Raw pages: `src-pages/a-*` with
HTTP status, URL, UTC time and SHA-256 in `src-pages/index.txt` (lines starting `a-`).

## What was verified

Every `quote_de` was checked by script against the saved page text (whitespace and soft hyphens
normalised; PDFs via `pdftotext`). All 64 quotes were found in a page that returned HTTP 200.
Every deadline, document and cost points to an existing fact id. A negative test with altered
quotes and a bad fact id failed as expected.

- **Anmeldung**: BMG §§ 17, 18, 19, 23, 24, 27, 54 (gesetze-im-internet.de) and the Berlin
  service page 120686 (German). The deadline is two weeks after moving in. The landlord must
  confirm the move-in within the same period. The fine for late registration is up to EUR 1,000.
  Registration is free in Berlin. Online registration in Berlin is open only to German and EU
  citizens aged 18 or over with an eID card. It is not possible with an eAT, so non-EU
  newcomers must go in person. Applicants may need civil-status certificates for a first
  Berlin registration.
- **Steuer-ID**: BZSt main page, FAQ, re-notification form and ELStAM page; AO § 139b;
  EStG § 39c. The tax ID is sent automatically, by letter only, after the registration office
  sends the data. Contact the BZSt if it has not arrived after three months. Re-notification
  currently takes up to four weeks. Without a tax ID, the employer can use expected tax data for
  at most three calendar months. After that, tax class VI applies retroactively.
- **Rundfunkbeitrag**: rundfunkbeitrag.de (home, citizens' info, register, exemption, students,
  registration-data, press, English page), the RBStV PDF and the exemption leaflet. The fee is
  EUR 18.36 per month per dwelling. Every adult resident is a holder. Report the dwelling
  "unverzüglich" (without undue delay). Not reporting within one month is an administrative
  offence. One resident's registration covers the whole flat. BAföG recipients who do not live
  with their parents can be exempted on application.

## Conflicts and wording differences between sources

- **14 days vs. two weeks**: Berlin says "14 Tagen", while BMG § 17(1) says "zwei Wochen". They
  mean the same; the JSON uses 14 with the law as basis.
- **Meldebestätigung vs. Meldebescheinigung**: Berlin says you receive a "Meldebestätigung" (BMG § 24(2), free,
  issued at registration). The "Meldebescheinigung" (BMG § 18) is a separate certificate on
  request. Many guides mix these up; the site should say "Meldebestätigung" for what you get.
- **Lost tax ID**: The BZSt English page also lists a 2011 ELStAM information letter as a place
  to find the IdNr. That is irrelevant for newcomers, and the German page no longer lists it.
- **Addresses differ**: The BZSt FAQ gives "Referat St II 7" as the postal unit for IdNr requests.
  The main page gives "Referat St II 3" for children's IdNr requests. These are different
  cases, not a conflict. No postal address was put in the JSON.
- **Source of the RBStV text**: It is the broadcasters' own PDF ("Eine Information von ARD, ZDF und
  Deutschlandradio", status 11.2020). It was not cross-checked against an official state law
  portal (see unverified).

## Changed recently (per the pages fetched today)

- **Benefit renamed**: rundfunkbeitrag.de and the exemption leaflet now say "Grundsicherungsgeld
  (früher Bürgergeld)" (formerly Bürgergeld).
- **New registration-data match**: Press release of 05.11.2026: a fourth nationwide
  registration-data match is starting. Letters go out from mid-December 2026 to people whose
  dwelling has no fee account. Newcomers may receive one even if a flatmate already pays.
- **Other Beitragsservice changes**: Online account-balance check since 28.09.2026. The
  Beitragsservice has sent a one-time payment schedule instead of recurring payment requests
  since 02.06.2025.
- **BZSt backlog**: The BZSt warns of a high request volume and a current re-notification time of
  four weeks.
- **Fee unchanged**: The EUR 18.36 fee is what all pages show today. No change was announced on
  the pages fetched.

## Not verified (details in JSON `unverified`)

- **Tax ID timing**: The typical time until the tax ID letter arrives is not published by the
  BZSt.
- **Tax ID fee**: No page says whether the tax ID costs anything.
- **Berlin English page**: It returned HTTP 404.
- **BZSt English FAQ**: It returned HTTP 404.
- **RBStV**: An official consolidated text was not checked.
- **Bank and phone contracts**: The claim that they require the Anmeldung appears on no
  official page checked.
- **Berlin state broadcaster**: Which state broadcaster covers Berlin was not checked.
