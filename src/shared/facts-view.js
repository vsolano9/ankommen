// Renders cited requirements as plain DOM elements. Text only: no HTML strings, so data
// can never inject markup.

/**
 * Small element builders for the requirements and plan views.
 */
export class FactsView {
  /**
   * Create an element with optional class and text.
   *
   * :param tag: The tag name.
   * :param className: The class attribute, or "".
   * :param text: The text content, or undefined.
   * :return: The element.
   */
  static el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  /**
   * A German term, marked as German so screen readers pronounce it right.
   *
   * :param text: The German text.
   * :return: A span element.
   */
  static de(text) {
    const span = FactsView.el("span", "de", text);
    span.lang = "de";
    return span;
  }

  /**
   * Create a link that opens an official source in a new tab.
   *
   * :param url: The address (https only; anything else renders as text).
   * :param label: The link text.
   * :return: The element.
   */
  static link(url, label) {
    if (!/^https:\/\//.test(String(url))) {
      return FactsView.el("span", "", label);
    }
    const anchor = FactsView.el("a", "", label);
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    return anchor;
  }

  /**
   * Render one step's requirements, as Requirements.forSituation returns them.
   *
   * :param result: The requirements result.
   * :return: An article element.
   */
  static step(result) {
    const card = FactsView.el("article", "step-card");
    if (!result.ok) {
      card.append(FactsView.el("p", "refusal", result.reason));
      return card;
    }
    const heading = FactsView.el("h3", "", result.title);
    if (result.title_de) {
      heading.append(" ", FactsView.de(result.title_de));
    }
    card.append(heading);
    if (!result.applies) {
      card.append(FactsView.el("p", "not-applies", result.why_not));
      card.append(FactsView.sources(result.sources));
      return card;
    }
    if (result.glance && result.glance.length) {
      const strip = FactsView.el("dl", "glance");
      for (const item of result.glance) {
        const cell = FactsView.el("div", "glance-item");
        cell.append(FactsView.el("dt", "", item.label), FactsView.el("dd", "", item.value));
        strip.append(cell);
      }
      card.append(strip);
    }
    card.append(FactsView.el("p", "summary", result.summary));
    if (result.deadline) {
      const deadline = FactsView.el("p", "deadline");
      deadline.append(FactsView.el("strong", "", "Deadline: "), result.deadline.text);
      card.append(deadline);
    }
    if (result.documents.length) {
      card.append(FactsView.el("h4", "", "Bring"));
      const list = FactsView.el("ul", "documents");
      for (const doc of result.documents) {
        const item = FactsView.el("li", "", doc.en);
        if (doc.de) {
          item.append(" ", FactsView.de(doc.de));
        }
        list.append(item);
      }
      card.append(list);
    }
    if (result.cost) {
      const cost = FactsView.el("p", "cost");
      cost.append(FactsView.el("strong", "", "Cost: "), result.cost);
      card.append(cost);
    }
    if (result.notes.length) {
      const notes = FactsView.el("ul", "notes");
      for (const note of result.notes) {
        notes.append(FactsView.el("li", "", note));
      }
      card.append(notes);
    }
    if (result.how && result.how.length) {
      card.append(FactsView.el("h4", "", "How it works"));
      const how = FactsView.el("ol", "how");
      for (const line of result.how) {
        how.append(FactsView.el("li", "", line));
      }
      card.append(how);
    }
    if (result.city && result.city.how_en && result.city.how_en.length) {
      card.append(FactsView.el("h4", "", `In ${result.city_name || "the city"}`));
      const city = FactsView.el("ul", "city");
      for (const line of result.city.how_en) {
        city.append(FactsView.el("li", "", line));
      }
      for (const link of result.city.links || []) {
        const item = FactsView.el("li");
        item.append(FactsView.link(link.url, link.label));
        city.append(item);
      }
      card.append(city);
    }
    card.append(FactsView.sources(result.sources));
    return card;
  }

  /**
   * Render the cited sources with their German quotes.
   *
   * :param sources: [{id, title, url, quote_de}].
   * :return: A details element.
   */
  static sources(sources) {
    const box = FactsView.el("details", "sources");
    box.append(FactsView.el("summary", "", `Sources (${sources.length})`));
    const list = FactsView.el("ol");
    for (const source of sources) {
      const item = FactsView.el("li");
      item.append(FactsView.link(source.url, source.title));
      if (source.quote_de) {
        const quote = FactsView.el("blockquote", "", source.quote_de);
        quote.lang = "de";
        item.append(quote);
      }
      list.append(item);
    }
    box.append(list);
    return box;
  }
}
