// Mounts the assistant inside the page. Adapted from the agentify-website skill's
// templates/site.js (Apache-2.0): each site's site.js calls AssistantMount.start() with
// its greeting, its dialogs and, on the desk, a guard that checks every request before
// it may leave for another site.
import { ConsentGuard } from "./consent-guard.js";
import { ErrorHints } from "./error-hints.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "";

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings. With no irreversible action,
   * leave this empty.
   */
  static DIALOGS = {};

  /**
   * Optional check of each partner request before the consent card: (info) => null to
   * go on, or a reason string to stop the request without contacting anyone.
   */
  static guard = null;

  /**
   * Optional log of each partner request and its outcome: (entry) => void.
   */
  static onRequest = null;

  /**
   * Optional readable details for an irreversible action, as reviewDetails() returns them.
   */
  static details = null;

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start(options = {}) {
    Object.assign(AssistantMount, options);
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("../", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("../runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = ConsentGuard.wrap(AssistantMount.askWithFocus, {
        check: AssistantMount.guard || undefined,
        log: AssistantMount.onRequest || undefined,
      });
      // Without a key the chat cannot answer yet. This is the same test as the
      // runtime's "API key required" badge in runtime/ui.js.
      const needsKey = !booted.engine.mockLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      // Pages that offer a demo video show it to visitors without a key.
      const demo = document.querySelector("#assistant-demo");
      if (demo) {
        demo.hidden = !needsKey;
      }
      AssistantMount.watchErrors();
      AssistantMount.watchTables();
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant. Say why, as the runtime put it
      // (for example a network that failed validation), so the refusal is visible.
      const reason = String(error?.message || "").trim().slice(0, 240).replace(/[.\s]+$/, "");
      status.textContent = `The assistant could not load${reason ? ` (${reason})` : ""}. You can still use the page directly.`;
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Watch the chat for provider errors and add a plain-language hint under each one, once
   * (error-hints.js). Free models are often busy (HTTP 429).
   */
  static watchErrors() {
    const box = document.querySelector("#ns-msgs");
    if (!box || typeof MutationObserver === "undefined") {
      return;
    }
    const check = () => {
      for (const message of box.querySelectorAll(".ns-msg.bot:not([data-hinted])")) {
        const text = message.textContent || "";
        // A streaming answer is still growing; only an error bubble starts with the marker.
        if (!/^\s*⚠/u.test(text)) {
          continue;
        }
        message.dataset.hinted = "1";
        const hintText = ErrorHints.hintFor(text);
        if (hintText) {
          const hint = document.createElement("p");
          hint.className = "assistant-hint";
          hint.setAttribute("role", "note");
          hint.textContent = hintText;
          message.after(hint);
        }
      }
    };
    new MutationObserver(check).observe(box, { childList: true, subtree: true, characterData: true });
  }

  /**
   * Label each table cell in the chat with its column header, so assistant.css can show a
   * table's rows as labelled blocks in the narrow chat column. Roles keep the table
   * semantics that display: block would drop.
   *
   * :param root: Where to look; the chat by default.
   */
  static stackTables(root = document.querySelector("#ns-msgs")) {
    for (const table of root?.querySelectorAll("table:not([data-stacked])") || []) {
      const headers = [...table.querySelectorAll("thead th")].map((th) => (th.textContent || "").trim());
      table.setAttribute("role", "table");
      for (const th of table.querySelectorAll("thead th")) {
        th.setAttribute("role", "columnheader");
      }
      for (const row of table.querySelectorAll("tr")) {
        row.setAttribute("role", "row");
        [...row.children].forEach((cell, index) => {
          if (cell.tagName === "TD") {
            cell.setAttribute("role", "cell");
            if (headers[index]) {
              cell.dataset.label = headers[index];
            }
          }
        });
      }
      table.dataset.stacked = "1";
    }
  }

  /**
   * Stack every table that appears in the chat (stackTables).
   */
  static watchTables() {
    const box = document.querySelector("#ns-msgs");
    if (!box || typeof MutationObserver === "undefined") {
      return;
    }
    AssistantMount.stackTables(box);
    new MutationObserver(() => AssistantMount.stackTables(box)).observe(box, { childList: true, subtree: true });
  }

  /**
   * Start the chat over, as the runtime's own New chat does: the model's conversation
   * history and the messages go, and "Always allow" choices are forgotten.
   *
   * :return: False while the assistant is still answering (nothing changes), else true.
   */
  static forgetChat() {
    if (typeof document === "undefined") {
      return true;
    }
    if (document.querySelector(".ns-inputbar")?.dataset.turnActive === "true") {
      return false;
    }
    document.querySelector("#ns-newchat")?.click();
    AssistantMount.engine?.onConsent?.forget?.();
    return true;
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Show the runtime's consent card, focus it while it waits, then put focus back in the
   * chat. ConsentGuard wraps this, so the page's check runs before every request.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer: "allow", "always" or "decline".
   */
  static async askWithFocus(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    return AssistantMount.details ? AssistantMount.details(action, args) : {};
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus({ preventScroll: true });
    }
  }
}

