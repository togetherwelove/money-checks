import { AssetConfig } from "../constants/assets";
import type { AssetDraft, AssetPortfolio, AssetValuation, PersonalAsset } from "../types/asset";
import type { AssetMovement } from "../types/assetLink";
import type { PaymentCashAsset } from "../types/paymentAsset";
import { loanSettingsError } from "../utils/loanRepayment";
import { assetDraftError, assetToday } from "../utils/assets";
import { supabase } from "./supabase";
import { logAppError } from "./logAppError";

const AssetTableOrderColumns = {
  personal_assets: ["id"],
  personal_asset_valuations: ["id"],
  ledger_asset_movements: ["asset_id", "entry_id"],
} as const;

async function readAllRows<T>(
  table: keyof typeof AssetTableOrderColumns,
  bookId: string,
  signal?: AbortSignal,
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += AssetConfig.historyPageSize) {
    let query = supabase.from(table).select("*").eq("book_id", bookId);
    for (const column of AssetTableOrderColumns[table]) query = query.order(column);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.range(offset, offset + AssetConfig.historyPageSize - 1);
    if (signal?.aborted) return [];
    if (error) {
      logAppError("PersonalAssets", { code: error.code, message: error.message }, { table });
      throw error;
    }
    rows.push(...(data as T[]));
    if (data.length < AssetConfig.historyPageSize) return rows;
  }
}
export type AssetQueryScope = "balances" | "full";

// A quick action only needs one approved account. Without a rule, any matching ID
// means the composer must ask the user, so no balance or account name is needed.
export async function verifyPaymentAssets(bookId: string, signal: AbortSignal, assetId?: string) {
  const table = supabase.from("personal_assets");
  const query = assetId
    ? table
        .select("id,book_id,user_id,is_shared,kind,deleted_on,name,current_balance")
        .eq("id", assetId)
    : table.select("id");
  const { data, error } = await query
    .eq("book_id", bookId)
    .eq("kind", "cash")
    .is("deleted_on", null)
    .limit(1)
    .abortSignal(signal);
  if (error) throw error;
  if (!data || signal.aborted || (!assetId && data.length > 0)) return;
  return { assets: data as PaymentCashAsset[] };
}

export async function fetchPersonalAssets(
  bookId: string,
  scope: AssetQueryScope = "full",
  signal?: AbortSignal,
): Promise<AssetPortfolio> {
  // A new cash entry uses current_balance. Only loan terms and edits require history.
  if (scope === "balances") {
    return {
      assets: await readAllRows<PersonalAsset>("personal_assets", bookId, signal),
      valuations: [],
    };
  }
  const [assets, valuations, movements] = await Promise.all([
    readAllRows<PersonalAsset>("personal_assets", bookId, signal),
    readAllRows<AssetValuation>("personal_asset_valuations", bookId, signal),
    readAllRows<AssetMovement>("ledger_asset_movements", bookId, signal),
  ]);
  return { assets, valuations, movements };
}

export async function savePersonalAsset(
  id: string | null,
  draft: AssetDraft,
  bookId: string,
  shared = false,
  replaceBalance = true,
) {
  const validation = assetDraftError(draft) ?? loanSettingsError(draft);
  if (validation) throw new Error(validation);
  const { error } = await supabase.rpc("save_personal_asset", {
    p_id: id,
    p_book: bookId,
    p_shared: shared,
    p_kind: draft.kind,
    p_name: draft.name.trim(),
    p_note: draft.note,
    p_date: draft.date,
    p_details: { ...draft, replaceBalance },
  });
  if (error) throw error;
}
export async function deletePersonalAsset(id: string) {
  const { error } = await supabase.rpc("delete_personal_asset", { p_id: id, p_date: assetToday() });
  if (error) throw error;
}
