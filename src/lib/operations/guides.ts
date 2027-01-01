import { ChatGptCopy } from "../../constants/chatGptConnection";
import { CategoryHelp, HelpFaqGroups } from "../../constants/helpFaq";

type GuideItem = { title?: string; body: string };
type FaqItem = { id: string; question: string; answer: string };
type FaqSection = { id: string; items: FaqItem[] };
type GuideGroup = "faq" | "tutorial" | "chatgpt";
export type GuideRow = {
  kind: GuideGroup;
  section: string;
  item_key: string;
  enabled: boolean;
  title: string | null;
  body: string | null;
};

export function validGuideRows(data: unknown): data is GuideRow[] {
  return (
    Array.isArray(data) &&
    data.every(
      (row) =>
        row &&
        ["faq", "tutorial", "chatgpt"].includes(row.kind) &&
        typeof row.section === "string" &&
        typeof row.item_key === "string" &&
        typeof row.enabled === "boolean" &&
        (row.title === null || typeof row.title === "string") &&
        (!row.enabled ||
          (typeof row.body === "string" &&
            row.body.trim() &&
            (row.kind !== "faq" || row.title?.trim()))),
    )
  );
}

export function resolveGuides(rows: GuideRow[]) {
  const faq = new Map<string, FaqSection>();
  const tutorial = new Map<string, GuideItem | null>();
  const chat = new Map<string, GuideItem[]>();
  const descriptions = new Map<string, string>();
  for (const row of rows) {
    const item =
      row.enabled && row.body ? { title: row.title?.trim(), body: row.body.trim() } : null;
    if (row.kind === "tutorial") {
      tutorial.set(`${row.section}.${row.item_key}`, item);
    } else if (item && row.kind === "chatgpt" && row.section === "status") {
      descriptions.set(row.item_key, item.body);
    } else if (item && row.kind === "chatgpt") {
      const list = chat.get(row.section) ?? [];
      list.push(item);
      chat.set(row.section, list);
    } else if (item?.title && row.kind === "faq") {
      const group = faq.get(row.section) ?? { id: row.section, items: [] as FaqItem[] };
      group.items.push({
        id: `${row.section}.${row.item_key}`,
        question: item.title,
        // Older guide feeds still point to the separate category screen.
        answer:
          row.section === CategoryHelp.section &&
          row.item_key === CategoryHelp.item &&
          CategoryHelp.previousDirections.some((text) => item.body.includes(text))
            ? CategoryHelp.answer
            : item.body,
      });
      faq.set(row.section, group);
    }
  }
  const texts = (key: string) => (chat.get(key) ?? []).map(({ body }) => body);
  const queryExamples = [...new Set([...texts("check"), ...texts("query")])];
  return {
    faq: [...faq.values()],
    tutorial,
    chat: {
      descriptions,
      guideTitle: chat.get("step")?.[0]?.title ?? ChatGptCopy.guide,
      steps: texts("step"),
      help: chat.get("help")?.[0],
      hint: chat.get("hint")?.[0],
      verify: texts("verify")[0],
      queryExamples,
      entryExamples: [...new Set([...queryExamples, ...texts("entry")])],
    },
  };
}

export type Guides = ReturnType<typeof resolveGuides>;
export const offlineGuides: Guides = {
  faq: HelpFaqGroups.map(({ id, items }) => ({ id, items: [...items] })),
  tutorial: new Map(),
  chat: {
    descriptions: new Map(Object.entries(ChatGptCopy.description)),
    guideTitle: ChatGptCopy.guide,
    steps: [...ChatGptCopy.steps],
    help: { title: ChatGptCopy.help, body: ChatGptCopy.troubleshooting },
    hint: { title: ChatGptCopy.examples, body: ChatGptCopy.exampleHint },
    verify: ChatGptCopy.verify,
    queryExamples: [ChatGptCopy.check, ...ChatGptCopy.queries],
    entryExamples: [ChatGptCopy.check, ...ChatGptCopy.queries, ChatGptCopy.entry],
  },
};
