// Picks the facts of one administrative step that apply to a visitor's situation.
// Pure data in, data out: the office page, the office's bridge read and the tests all
// call it, so every place answers from the same rules. No personal data goes in: only
// the visitor's group (EU or not) and main activity.

/**
 * The situation categories a step can depend on. Nothing else about the visitor is used.
 */
export const GROUPS = ["eu", "ch", "non_eu"];
export const ACTIVITIES = ["employee", "student", "self_employed", "other"];

/**
 * Filters a step's documents, notes and variants to one situation and attaches sources.
 */
export class Requirements {
  /**
   * Check a situation and return it with only the known categories.
   *
   * :param situation: An object with group and activity.
   * :return: {ok: true, situation} or {ok: false, reason, field}.
   */
  static checkSituation(situation) {
    const group = situation && situation.group;
    const activity = situation && situation.activity;
    if (!GROUPS.includes(group)) {
      return { ok: false, reason: `group must be one of ${GROUPS.join(", ")}.`, field: "group" };
    }
    if (!ACTIVITIES.includes(activity)) {
      return { ok: false, reason: `activity must be one of ${ACTIVITIES.join(", ")}.`, field: "activity" };
    }
    return { ok: true, situation: { group, activity } };
  }

  /**
   * Tell whether a rule's audience includes the situation. A missing list means everyone.
   *
   * :param who: {groups?: string[], activities?: string[]} or undefined.
   * :param situation: A checked situation.
   * :return: True when the rule applies.
   */
  static appliesTo(who, situation) {
    if (!who) {
      return true;
    }
    const groupOk = !who.groups || who.groups.includes(situation.group);
    const activityOk = !who.activities || who.activities.includes(situation.activity);
    return groupOk && activityOk;
  }

  /**
   * Return what one step asks of a visitor in a situation, with the sources it cites.
   *
   * :param office: The office data (see data/README.md), with steps and facts.
   * :param stepId: The step id, such as "anmeldung".
   * :param situation: {group, activity}.
   * :return: {ok: true, ...facts} or {ok: false, reason, field}.
   */
  static forSituation(office, stepId, situation) {
    const checked = Requirements.checkSituation(situation);
    if (!checked.ok) {
      return checked;
    }
    const step = office.steps.find((candidate) => candidate.id === stepId);
    if (!step) {
      const known = office.steps.map((candidate) => candidate.id).join(", ");
      return { ok: false, reason: `This office covers ${known}, not ${stepId}.`, field: "step" };
    }
    const who = checked.situation;
    if (!Requirements.appliesTo(step.applies, who)) {
      return {
        ok: true,
        step: step.id,
        title: step.title_en,
        applies: false,
        why_not: step.not_applies_en || "This step does not apply to this situation.",
        sources: Requirements.sources(office, [step.not_applies_fact]),
        checked: office.checked,
      };
    }
    const documents = step.documents.filter((doc) => Requirements.appliesTo(doc.who, who));
    const notes = (step.notes || []).filter((note) => Requirements.appliesTo(note.who, who));
    const deadline = (step.deadline_variants || []).find((variant) => Requirements.appliesTo(variant.who, who)) || step.deadline;
    const glance = (step.glance || []).filter((item) => Requirements.appliesTo(item.who, who));
    const factIds = [
      deadline && deadline.fact,
      ...glance.map((item) => item.fact),
      step.cost_fact,
      ...documents.map((doc) => doc.fact),
      ...notes.map((note) => note.fact),
      ...(step.facts || []),
    ];
    return {
      ok: true,
      step: step.id,
      title: step.title_en,
      title_de: step.title_de,
      applies: true,
      summary: step.summary_en,
      glance: glance.map((item) => ({ label: item.label, value: item.value_en })),
      deadline: deadline ? { text: deadline.text_en, basis: deadline.basis } : null,
      documents: documents.map((doc) => ({ en: doc.en, de: doc.de })),
      notes: notes.map((note) => note.en),
      cost: step.cost_en,
      how: step.how_en,
      city: step.city,
      city_name: office.office ? office.office.city : undefined,
      sources: Requirements.sources(office, factIds),
      checked: office.checked,
    };
  }

  /**
   * List the cited facts once each, in citation order.
   *
   * :param office: The office data with its facts map.
   * :param factIds: Fact ids, possibly with gaps or repeats.
   * :return: [{id, title, url, quote_de}] for the ids that exist.
   */
  static sources(office, factIds) {
    const seen = new Set();
    const out = [];
    for (const id of factIds) {
      if (!id || seen.has(id) || !office.facts[id]) {
        continue;
      }
      seen.add(id);
      const fact = office.facts[id];
      out.push({ id, title: fact.source_title, url: fact.source_url, quote_de: fact.quote_de });
    }
    return out;
  }
}
