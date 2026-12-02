// Mounts the office assistant. The page works without it.
import { AssistantMount } from "./shared/assistant-mount.js";
import { OFFICE } from "./data/office.js";

if (typeof window !== "undefined") {
  await AssistantMount.start({
    GREETING: `Ask me about ${OFFICE.office.topic_en}: who must do it, by when, what to bring and what it costs. Tell me if you are an EU or non-EU citizen and whether you work, study or are self-employed. I quote official sources; the office has the final word.`,
  });
}
