export const sampleLedger = {
  bookId: "sample-ledger",
  date: "2026-12-13",
  userId: "sample-owner",
} as const;

const responses: Record<string, unknown> = {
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
