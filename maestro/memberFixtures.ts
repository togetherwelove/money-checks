import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from "../src/constants/expenseCategories";

export const sampleLedger = {
  bookId: "sample-ledger",
  date: "2026-12-13",
  userId: "sample-owner",
} as const;

const otherUserId = "sample-editor";
const food = EXPENSE_CATEGORIES.find(({ label }) => label === EXPENSE_CATEGORY_LABELS.food);
if (!food) throw new Error("테스트에 필요한 식비 분류가 없어요.");

// Both expenses were entered by the same person for different members.
const bakery = {
  id: "sample-recent",
  user_id: sampleLedger.userId,
  target_member_id: sampleLedger.userId,
  target_member_display_name: "나",
  created_at: "2026-12-12T08:30:00Z",
  revision: "sample-revision",
  occurred_on: "2026-12-12",
  entry_type: "expense",
  content: "동네 빵집",
  amount: 7200,
  category: food.label,
  category_id: food.id,
  note: "",
  author_display_name: "나",
};
const purchases = [
  bakery,
  {
    ...bakery,
    id: "sample-market",
    created_at: "2026-12-12T06:30:00Z",
    content: "과일 가게",
    amount: 3600,
    target_member_id: otherUserId,
    target_member_display_name: "지민",
  },
];

export const chartBookId = "sample-chart";
export const chartPurchases = [
  { ...bakery, id: "rent", category: "주거비", category_id: "rent", amount: 125000 },
  { ...bakery, id: "bus", category: "교통", category_id: "transport", amount: 82000 },
  { ...bakery, id: "mall", category: "쇼핑", category_id: "shopping", amount: 43000 },
  { ...bakery, id: "art", category: "문화생활", category_id: "art", amount: 21500 },
  { ...bakery, id: "clinic", category: "의료", category_id: "medical", amount: 13900 },
  bakery,
  { ...purchases[1], category: "과일", category_id: "fruit" },
];

const responses: Record<string, unknown> = {
  get_app_operations: {
    revision: "1af4d391-3558-4401-a9f1-16471f44cb21",
    guides_revision: "3da98e8e-d2ae-44ce-ba9b-61d04b1d0200",
    server_time: new Date().toISOString(),
    next_change: null,
    guides: [],
    ads: [],
    campaigns: [],
  },
  get_ledger_book_members: [
    { user_id: sampleLedger.userId, display_name: "나", role: "owner" },
    { user_id: otherUserId, display_name: "지민", role: "editor" },
    {
      user_id: "sample-family",
      display_name: "생활비를 함께 기록하는 우리 가족 대표",
      role: "editor",
    },
  ],
  personal_assets: [
    { id: "sample-asset", kind: "cash", name: "생활비 통장", current_balance: 100000 },
    { id: "sample-other", kind: "cash", name: "저축 통장", current_balance: 200000 },
  ],
};

let failMemberLookup = false;
export function failNextMemberLookup() {
  failMemberLookup = true;
}

// Only the simulator entry point loads this file, before Supabase captures fetch.
globalThis.fetch = async (input, options) => {
  const url = typeof input === "string" ? input : "url" in input ? input.url : input.href;
  const resource = new URL(url).pathname.split("/").at(-1) ?? "";
  if (failMemberLookup && resource === "get_ledger_book_members") {
    failMemberLookup = false;
    return new Response(JSON.stringify({ message: "QA member lookup failure" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  let response = responses[resource] ?? [];
  if (resource === "get_ledger_list_page" || resource === "get_filtered_ledger_totals") {
    const params = typeof options?.body === "string" ? JSON.parse(options.body) : {};
    const ids = params.p_member_ids;
    const source = params.p_book_id === chartBookId ? chartPurchases : purchases;
    const matches = source.filter((row) =>
      (!ids || ids.includes(row.target_member_id)) &&
      (!params.p_category_ids || params.p_category_ids.includes(row.category_id)) &&
      (!params.p_entry_type || params.p_entry_type === row.entry_type) &&
      (!params.p_date_from || params.p_date_from <= row.occurred_on) &&
      (!params.p_date_to || params.p_date_to >= row.occurred_on)
    );
    response =
      resource === "get_ledger_list_page"
        ? matches
        : [
            {
              currency: params.p_default_currency,
              income: 0,
              expense: matches.reduce((sum, row) => sum + row.amount, 0),
            },
          ];
  }
  return new Response(JSON.stringify(response), {
    headers: { "Content-Type": "application/json" },
  });
};
