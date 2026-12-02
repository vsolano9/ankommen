// Curation for scripts/curate.mjs: who each researched line applies to, the office
// sites' names and colours, and the desk's step graph with due-date rules. Every rule
// cites a fact id from data/research/part-*.json; curate.mjs fails on an unknown id.
//
// documents[i] matches the research step's documents[i]: {who} keeps it as a document for
// that audience (no who = everyone), {note, who} turns it into a note, "drop" leaves it out.

const EU = { groups: ["eu", "ch"] };
const SWISS = { groups: ["ch"] };
const WORK_OR_STUDY = { activities: ["employee", "student"] };
const STATUTORY = { activities: ["employee", "student"] };
const NON_EU = { groups: ["non_eu"] };

export const CURATION = {
  // The city the office sites cover: the research's city block key and the name shown.
  city: { key: "berlin", name: "Berlin" },
  offices: {
    buergeramt: {
      meta: {
        id: "buergeramt",
        name_en: "Ankommen registration guide",
        short_en: "registration",
        topic_en: "registering your address (Anmeldung)",
        lede_en: "Who must register an address in Germany, by when, what to bring and how it works in Berlin, for EU and non-EU newcomers.",
        primary: "#1e40af",
      },
      steps: {
        anmeldung: {
          glance: [
            { label: "Deadline", value_en: "2 weeks after moving in", fact: "a1" },
            { label: "Cost", value_en: "Free in Berlin", fact: "a19" },
            { label: "Where", value_en: "A Bürgeramt, by appointment", fact: "a15" },
          ],
          summary_en: "Everyone who moves into a home in Germany registers the address at the registration office (Bürgeramt in Berlin) and receives a free confirmation of registration (Meldebestätigung).",
          documents: [
            {},
            { who: EU },
            { who: NON_EU },
            {},
            { note: "Bring marriage or birth certificates if you have them: Berlin may ask for them at a first registration in Berlin." },
            { note: "Someone else can register for you with your written power of attorney and the form signed by you." },
          ],
          cost_fact: "a19",
        },
      },
    },
    krankenkasse: {
      meta: {
        id: "krankenkasse",
        name_en: "Ankommen health insurance guide",
        short_en: "health insurance",
        topic_en: "health insurance (Krankenversicherung)",
        lede_en: "Who must be insured in Germany, which Krankenkasse rules apply to employees, students and the self-employed, and the deadlines, for EU and non-EU newcomers.",
        primary: "#0f766e",
      },
      steps: {
        krankenversicherung: {
          glance: [
            { label: "Deadline", value_en: "2 weeks after starting work", who: { activities: ["employee"] }, fact: "b9" },
            { label: "Deadline", value_en: "Before you enrol", who: { activities: ["student"] }, fact: "b17" },
            { label: "Deadline", value_en: "Insured from the start; late cover costs a surcharge", who: { activities: ["self_employed", "other"] }, fact: "b3" },
            { label: "Choice", value_en: "You pick the Krankenkasse", who: STATUTORY, fact: "b7" },
            { label: "Card", value_en: "The Krankenkasse issues your eGK", who: STATUTORY, fact: "b20" },
          ],
          summary_en: "Everyone who lives in Germany must have health insurance. Employees under the income limit are compulsorily insured in statutory insurance and choose a Krankenkasse; students usually are too. People whose main occupation is self-employment are not compulsorily insured there but must still have cover.",
          deadline_variants: [
            { who: { activities: ["student"] }, text_en: "Before you enrol: prove your insurance status to the university; your Krankenkasse reports it.", basis: "SGB V § 199a", fact: "b17" },
            { who: { activities: ["self_employed", "other"] }, text_en: "Insurance is compulsory while you live in Germany. Taking out private cover more than one month after the duty starts costs a surcharge of one monthly premium per month uninsured.", basis: "VVG § 193", fact: "b3" },
          ],
          documents: [
            { who: { activities: ["employee"] } },
            { who: STATUTORY },
            { who: { activities: ["student"] } },
            { note: "If you are privately insured and need a residence permit in Berlin: the insurer's certificate on scope and cost of cover (§ 257(2a) SGB V).", who: NON_EU },
          ],
          notes: [
            { en: "Employees are compulsorily insured in statutory insurance unless their regular pay is above the limit: EUR 77,400 a year (EUR 6,450 a month) in 2026.", who: { activities: ["employee"] }, fact: "b6" },
            { en: "From 1 January 2027 the limit rises to EUR 84,150 a year; the Bundesrat approved the regulation on 20 November 2026.", who: { activities: ["employee"] }, fact: "c1" },
            { en: "Membership starts on the first day of your job.", who: { activities: ["employee"] }, fact: "b11" },
            { en: "Your employer needs to know your Krankenkasse, which collects the social insurance contributions.", who: { activities: ["employee"] }, fact: "b15" },
            { en: "Students enrolled at state or state-recognised universities are compulsorily insured, as a rule up to age 30, unless they have a claim to benefits under international law.", who: { activities: ["student"] }, fact: "b16" },
            { en: "Before enrolment, ask your Krankenkasse to report your insurance status to the university.", who: { activities: ["student"] }, fact: "b17" },
            { en: "Students can apply to be exempted within three months of compulsory insurance starting.", who: { activities: ["student"] }, fact: "b19" },
            { en: "If your main occupation is self-employment you are not compulsorily insured as an employee or student; you must still have health cost insurance, for example a private policy. Applying more than one month late costs a surcharge.", who: { activities: ["self_employed", "other"] }, fact: "b23" },
            { en: "For an EU Blue Card in Berlin you need German statutory or comparable private insurance; foreign insurance is generally not enough.", who: { groups: ["non_eu"], activities: ["employee"] }, fact: "b62" },
          ],
          cost_fact: "b3",
          extra_facts: ["c3"],
        },
      },
    },
    bank: {
      meta: {
        id: "bank",
        name_en: "Ankommen bank account guide",
        short_en: "bank account",
        topic_en: "opening a bank account (Basiskonto)",
        lede_en: "Your legal right to a basic bank account in Germany, what the bank may ask for, how long it may take and what to do if it refuses.",
        primary: "#7c2d12",
      },
      steps: {
        bankkonto: {
          glance: [
            { label: "Right", value_en: "A basic account for anyone lawfully in the EU", fact: "b27" },
            { label: "Speed", value_en: "Offer within 10 business days", fact: "b29" },
            { label: "Bring", value_en: "Passport or ID, and your address", fact: "b38" },
          ],
          summary_en: "Anyone lawfully resident in the EU has a right to a basic payment account (Basiskonto), including people without a fixed address, asylum seekers and people with a Duldung. A bank may refuse only on legal grounds, for example when you already have a usable account in Germany. A registration certificate is not legally required.",
          documents: [
            {},
            { note: "No passport or ID? For a Basiskonto, a Duldung certificate or an arrival certificate (Ankunftsnachweis) is accepted.", who: NON_EU },
            {},
            {},
          ],
          notes: [
            { en: "A registered address (Meldebescheinigung) is not required by law; if you have a home, you give its address.", fact: "b39" },
            { en: "A Fiktionsbescheinigung is not enough to prove your identity for opening an account.", who: NON_EU, fact: "b49" },
            { en: "The broadcasting fee must, as a rule, be paid cashless, for example by direct debit from your account.", fact: "b45" },
          ],
          cost_fact: "b43",
          extra_facts: ["b33"],
        },
      },
    },
    auslaenderbehoerde: {
      meta: {
        id: "auslaenderbehoerde",
        name_en: "Ankommen residence permit guide",
        short_en: "residence permit",
        topic_en: "a residence permit (Aufenthaltstitel) for non-EU citizens",
        lede_en: "When non-EU newcomers in Berlin must apply for a residence permit, which documents the Landesamt für Einwanderung asks for, and what it costs. Covers employment (including the EU Blue Card) and study.",
        primary: "#9f1239",
      },
      steps: {
        aufenthaltstitel: {
          glance: [
            { label: "Deadline", value_en: "Before your entry visa expires", fact: "b58" },
            { label: "Cost", value_en: "EUR 100 for a first card", fact: "b68" },
            { label: "Where", value_en: "Online, Landesamt für Einwanderung", fact: "b60" },
          ],
          applies: NON_EU,
          not_applies_en: "EU and EEA citizens with freedom of movement, as workers or as non-workers with enough means to live on, need no residence permit; they register their address. Swiss citizens staying longer than three months receive an Aufenthaltserlaubnis-Schweiz from the immigration office instead.",
          not_applies_fact: "b75",
          extra_facts: ["b78", "b74"],
          summary_en: "Non-EU citizens who live in Berlin for more than three months need a residence title. Apply before your entry (D) visa expires; applying on time keeps your stay legal until the decision.",
          documents: [
            { who: WORK_OR_STUDY },
            { who: WORK_OR_STUDY },
            { who: { activities: ["employee"] } },
            { who: { activities: ["employee"] } },
            { who: { activities: ["employee"] } },
            { who: WORK_OR_STUDY },
            { who: { activities: ["employee"] } },
            { who: WORK_OR_STUDY },
            { who: { activities: ["student"] } },
            { who: { activities: ["student"] } },
          ],
          notes: [
            { en: "EU Blue Card minimum gross salary in 2026: EUR 4,225 a month, or EUR 3,827.85 in shortage occupations and for recent graduates.", who: { activities: ["employee"] }, fact: "b72" },
            { en: "Study permit: EUR 992 a month must be available, the amount set for 2026 and again for 2027, for example in a blocked account.", who: { activities: ["student"] }, fact: "c8" },
            { en: "A Schengen (C) visa can generally not be turned into a residence permit.", fact: "b55" },
            { en: "This guide lists documents for employment (including the EU Blue Card) and study permits only. For self-employment or other purposes, check the requirements with the Landesamt für Einwanderung.", who: { activities: ["self_employed", "other"] }, fact: null },
            { en: "If you entered visa-free (for example as a US, Canadian or Japanese citizen), apply within 90 days of entry.", fact: "b59" },
          ],
          cost_fact: "b68",
        },
      },
    },
  },
  desk: {
    steps: [
      {
        id: "anmeldung",
        office: "buergeramt",
        requires: [],
        due: { event: "move_in", days: 14, direction: "after", text_en: "Within two weeks of moving in (BMG § 17). Registering late can be fined.", fact: "a1" },
        what_en: "Register your address at a Bürgeramt with your landlord's move-in confirmation (Wohnungsgeberbestätigung) and your passport or ID. Free in Berlin; you get the confirmation at once.",
        facts: ["a9", "a17", "a19", "a20"],
      },
      {
        id: "steuer_id",
        office: null,
        requires: ["anmeldung"],
        due: null,
        due_variants: [
          {
            who: { activities: ["employee"] },
            due: { text_en: "Give it to your employer when you start. If it has not arrived through no fault of yours, the employer may use estimated tax data for up to three calendar months; after that, tax class VI applies retroactively (EStG § 39c).", fact: "s15" },
          },
        ],
        what_en: "Nothing to apply for: the Federal Central Tax Office (BZSt) sends your 11-digit tax ID by letter after you register. Put your surname on your mailbox. If nothing arrives within three months of registering, write to the BZSt with a copy of your ID and your registration confirmation.",
        facts: ["s1", "s2", "s3", "s4", "s12", "s16"],
      },
      {
        id: "rundfunkbeitrag",
        office: null,
        requires: [],
        due: { event: "move_in", months: 1, from_month_start: true, direction: "after", text_en: "Report your home without undue delay. The fee is owed from the first day of the month you move in, and not reporting within one month of that is an offence.", fact: "r8" },
        what_en: "One broadcasting fee per home (EUR 18.36 a month). If a flatmate already pays for the home, you do not register. Otherwise register online at rundfunkbeitrag.de. Students on BAföG who do not live with their parents can apply for an exemption; it is never automatic.",
        facts: ["r1", "r6", "r7", "r9", "r14", "r16", "r21"],
      },
      {
        id: "aufenthaltserlaubnis_schweiz",
        source: "aufenthaltstitel",
        title_en: "Get your Swiss residence document",
        title_de: "Aufenthaltserlaubnis-Schweiz",
        office: null,
        applies: SWISS,
        requires: ["anmeldung"],
        due: null,
        what_en: "Swiss citizens and their family members staying in Germany for more than three months receive an Aufenthaltserlaubnis-Schweiz from the immigration office (in Berlin, the Landesamt für Einwanderung).",
        facts: ["b78"],
      },
      {
        id: "krankenversicherung",
        office: "krankenkasse",
        requires: [],
        due: null,
        due_variants: [
          { who: { activities: ["employee"] }, due: { event: "start", days: 14, direction: "after", text_en: "Tell your employer your Krankenkasse within two weeks of starting work (SGB V § 175); otherwise the employer picks one for you.", fact: "b9" } },
          // Enrolment comes before the study start, on a date the desk does not ask for.
          { who: { activities: ["student"] }, due: { text_en: "Before you enrol: your Krankenkasse reports your insurance status to the university, which needs it for enrolment.", fact: "b17" } },
          { who: { activities: ["self_employed", "other"] }, due: { text_en: "Insurance is compulsory while you live here; taking out private cover more than one month after the duty starts costs a surcharge (VVG § 193).", fact: "b3" } },
        ],
        what_en: "Employees and students choose a Krankenkasse; if you are not compulsorily insured, take out other cover such as a private policy. The Krankenkasse confirms your membership and later sends your health card (eGK).",
        facts: ["b1", "b4", "b7", "b20"],
      },
      {
        id: "bankkonto",
        office: "bank",
        requires: [],
        due: null,
        what_en: "Ask for a Basiskonto: anyone lawfully resident in the EU has a right to one, and the bank must offer it within ten business days of a complete application unless a legal refusal ground applies, such as already having a usable account in Germany. Bring your passport or ID and your address; a registration certificate is not legally required.",
        facts: ["b27", "b29", "b33", "b38", "b39"],
      },
      {
        id: "aufenthaltstitel",
        office: "auslaenderbehoerde",
        applies: NON_EU,
        // The permit needs proof of health insurance. Registering first is advised, not
        // required: a tenancy agreement and the landlord's confirmation also prove the
        // address (b56, b57, b64). So registration orders the steps but sets no deadline.
        requires: ["krankenversicherung"],
        ideally_after: ["anmeldung"],
        due: { event: "visa_expiry", days: 0, direction: "before", text_en: "Apply before your entry visa expires, ideally six to eight weeks before; online applications open four months before. Applying on time keeps your stay legal until the decision.", fact: "b58" },
        what_en: "Apply online at the Berlin immigration office (Landesamt für Einwanderung) with your passport, proof of address, German health insurance, and your job contract or university admission. EUR 100 for a first card.",
        facts: ["b52", "b56", "b62", "b68", "b82"],
      },
    ],
  },
};
