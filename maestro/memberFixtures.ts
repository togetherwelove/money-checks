export const sampleLedger = {
  bookId: "sample-ledger",
  date: "2026-12-13",
  userId: "sample-owner",
} as const;

const responses: Record<string, unknown> = {
  get_app_operations: {
    revision: "1af4d391-3558-4401-a9f1-16471f44cb21",
    guides_revision: "3da98e8e-d2ae-44ce-ba9b-61d04b1d0200",
    server_time: new Date().toISOString(),
    next_change: null,
    guides: [],
    ads: [],
    campaigns: [
    {
      placement: "launch_popup",
      campaign_id: "chatgpt-plugin",
      audience: "all",
      frequency: "always",
      max_views: null,
      enabled: true,
      starts_at: null,
      ends_at: null,
      title: "ChatGPT에 알뜰 가계부 플러그인이 생겼어요",
      description: "알뜰 plus에서 사용할 수 있어요.",
    },
    ],
  },
  get_ledger_book_members: [
    { user_id: sampleLedger.userId, display_name: "나", role: "owner" },
    { user_id: "sample-editor", display_name: "지민", role: "editor" },
    {
      user_id: "sample-family",
      display_name: "생활비를 함께 기록하는 우리 가족 대표",
      role: "editor",
    },
  ],
  personal_assets: [{ id: "sample-asset", kind: "cash", name: "생활비 통장" }],
};

// Only the simulator entry point loads this file, before Supabase captures fetch.
globalThis.fetch = async (input) => {
  const url = typeof input === "string" ? input : "url" in input ? input.url : input.href;
  const resource = new URL(url).pathname.split("/").at(-1) ?? "";
  return new Response(JSON.stringify(responses[resource] ?? []), {
    headers: { "Content-Type": "application/json" },
  });
};
