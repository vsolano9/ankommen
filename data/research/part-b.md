# Part B: health insurance, bank account, residence permit (checked 2026-12-02)

Data: `part-b.json` (3 steps, 85 facts, 8 unverified items). Raw pages: `src-pages/b-*.html`, with every fetch logged in `src-pages/index.txt` (including failed ones). An automated check confirmed that every `quote_de` occurs in the saved page text, ignoring whitespace and soft hyphens. Every fact id referenced by deadlines and documents exists.

## What was verified

**Health insurance (Krankenversicherung)**
- General duty to be insured: VVG §193(3), with the exception for people in statutory insurance. Private cover started more than one month late costs a premium surcharge (§193(4)).
- Statutory insurance: employees are compulsorily insured under SGB V §5(1) no. 1 unless they earn above the limit (§6(1) no. 1). Students are covered by §5(1) no. 9; the self-employed are excluded by §5(5).
- Deadline: SGB V §175(3). Tell your employer your Krankenkasse without delay, and within two weeks of compulsory insurance starting at the latest. Otherwise the employer registers you: with your last Krankenkasse, or with one it chooses if you had none. Employee membership starts on the first day of employment (§186(1)).
- Why the employer needs your Krankenkasse: it must report you to the collecting agency when you start work (SGB IV §28a), and that agency is your Krankenkasse (SGB IV §28i). The Krankenkasse reports your membership back to the employer electronically (§175(3)).
- Students: before enrolment you must prove your insurance status, and the Krankenkasse reports it to the university (SGB V §199a(2)). Exemption must be requested within three months (§8(2)).
- Health card: the Krankenkasse issues an eGK to every insured person (§291(1)).
- **Versicherungspflichtgrenze 2026: EUR 77,400 a year / EUR 6,450 a month** (Bundesregierung page; the same figures are in the DRV table).

**Bank account (Bankkonto)**
- Right to a Basiskonto: ZKG §31(1). It covers everyone lawfully resident in the EU, including people without a fixed address, asylum seekers and people with a Duldung.
- The bank must offer the account within 10 business days (§31(2)). It must give you the official form free of charge (§33(2)). It may refuse if you already have a usable German account (§35), or on the grounds in §36. Fees must be "appropriate" (§41), and no maximum is set.
- Identification: GwG §11(4) requires name, place and date of birth, nationality, and a home address (or a postal address for Basiskonto applicants without a fixed home). GwG §12(1) requires a valid official photo ID. ZIdPrüfV §1(2) adds the Duldung certificate and arrival certificate for a Basiskonto.
- BaFin consumer page (fetched with a cookie jar after a WAF redirect): confirms all of the above, says a Fiktionsbescheinigung is **not** accepted as ID, and describes the free BaFin administrative procedure.
- Rundfunkbeitrag: it must as a rule be paid cashless. Cash is allowed only with proof of two Basiskonto refusals. Paying by SEPA direct debit means no payment requests.

**Residence permit (Aufenthaltstitel)**
- Duty: AufenthG §4(1). EU/EEA citizens are outside the AufenthG (§1(2) no. 1; FreizügG/EU §2(1), §12). Berlin LEA: EU/EEA citizens need no permit, only anmeldung.
- Timing: apply without delay after entry (§81(2)); AufenthV §39 no. 1 allows applying inside Germany on a D-visa. Nationals listed in AufenthV §41 must apply within 90 days.
- Fiktion: a title applied for on time counts as continuing, but not a Schengen visa (§81(4)). A late application only suspends deportation (§81(3)). The Fiktionsbescheinigung comes from §81(5). In Berlin the online-application PDF confirmation does this job, and the LEA sends a Fiktionsbescheinigung in proven emergencies.
- Berlin documents for the Blue Card (service.berlin.de 324659) and study permit (305244): passport copies, contract or job offer plus the employer form, degree, proof of residence, housing size and cost (Blue Card), health insurance proof, and enrolment and funds (study, EUR 992 a month in 2026). Fees: EUR 100 for an eAT card, EUR 56 for a sticker, plus EUR 6 for a photo at the terminal. An eAT takes 4 to 6 weeks.

## Conflicts and things to state carefully

1. **Bank and Meldebescheinigung (main conflict).** The law requires a *home address* (GwG §11(4)(1)(e)), not proof of registration. BaFin says explicitly: "Ein Wohnsitz im Sinne des Meldegesetzes ist nicht erforderlich. Wer einen festen Wohnsitz hat, muss die Wohnanschrift angeben." No official source checked documents banks routinely asking for a Meldebescheinigung, so this is logged as unverified rather than as a fact. The site should say: legally an address plus a valid passport or ID is enough; some banks may ask for more, and refusals of a Basiskonto can be taken to BaFin.
2. **Anmeldung before the residence permit is not strictly required in Berlin.** The LEA says register "möglichst vor dem Termin" (if possible before the appointment). It explicitly accepts a tenancy agreement plus the landlord's move-in confirmation instead. The Blue Card and study pages list either as proof of residence. So "Anmeldung first" is the recommended order, not a hard precondition.
3. **When to apply in Berlin. The LEA's own pages disagree:**
   - The appointments FAQ says to apply 6 to 8 weeks before the visa expires, and that another title is issued at the earliest 8 weeks before a 12-month D-visa expires.
   - The overview page (`/aufenthalt/befristet/`) says 6 weeks for the same case.
   - The service.berlin.de online-application pages say applications are possible at the earliest 4 months before expiry.

   The safe message is: apply online within the visa's validity, ideally 6 to 8 weeks before it expires, and never after it expires.
4. **Swiss citizens.** The brief assumed Swiss citizens need no residence document. The Berlin LEA says Swiss citizens *receive* an "Aufenthaltserlaubnis-Schweiz" for stays over three months, under the EU–Switzerland agreement. So the EU and EEA rule cannot simply be extended to Switzerland.
5. **Biometric photo.** The Berlin pages do not list a photo as a required document. They charge EUR 6 for a digital photo at the on-site terminal.
6. **"Bank account unlocks salary and rent".** No official source checked says this. GewO §107 only requires wages to be paid in euros. Logged as unverified.
7. **make-it-in-germany.com** returned a Radware bot-protection page to every curl fetch, so none of its text was used.

## Recent and upcoming changes

- **Versicherungspflichtgrenze 2027:** the cabinet draft of the Sozialversicherungsrechengrößen-Verordnung 2027 sets EUR 84,150 a year / EUR 7,012.50 a month. The cabinet adopted it on 7 October 2026 and it is due to take effect on 1 January 2027. BMAS lists the final regulation as "Noch nicht veröffentlicht" (not yet published), pending Bundesrat approval. **Update the site after publication, before 1 January 2027.**
- Blue Card salary thresholds (EUR 4,225.00, or EUR 3,827.85 reduced) and the study funds figure (EUR 992 a month) are stated as 2026 values and change each calendar year.
- Changing Krankenkasse no longer needs a cancellation notice; this has applied since 1 January 2021 (BMG).

## Failed or unused fetches (logged in index.txt)

- `b-bmg-vpg` (404)
- `b-zkidprv-1` (404, wrong URL; replaced by `b-zidpruefv`)
- `b-bafin-basiskonto` (301, then an error path)
- `b-bafin-basiskonto-en` (404)
- `b-drv-rechengroessen-2027` (503)
- `b-rundfunk-zahlung` (404)
- `b-mig-kv`, `b-mig-bank`, `b-mig-bank2` (Radware challenge)
