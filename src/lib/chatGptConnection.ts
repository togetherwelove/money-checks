import { ChatGptPlugin } from "../constants/chatGptConnection";
import { supabase } from "./supabase";

type ConnectionPermission = {
  client_id: string;
  book_name: string;
  can_write: boolean;
  can_manage_entries: boolean;
  may_manage_entries: boolean;
  can_use_assets: boolean;
  can_use_members: boolean;
};

export type ChatGptConnection =
  | { status: "free" | "checking" | "disconnected" | "reconnect" | "error" }
  | {
      status: "connected";
      bookName: string;
      canWrite: boolean;
      canManage: boolean;
      canUseAssets: boolean;
      canUseMembers: boolean;
    };

export async function fetchChatGptConnection(signal: AbortSignal): Promise<ChatGptConnection> {
  // The consent page saves the book before OAuth approval. Either record alone is insufficient.
  const [permissions, grants] = await Promise.all([
    supabase
      .rpc(ChatGptPlugin.permissionsRpc)
      .eq("client_id", ChatGptPlugin.clientId)
      .abortSignal(signal)
      .maybeSingle<ConnectionPermission>(),
    supabase.auth.oauth.listGrants(),
  ]);
  if (
    permissions.error ||
    grants.error ||
    !Array.isArray(grants.data) ||
    grants.data.some((grant) => typeof grant?.client?.id !== "string")
  ) {
    return { status: "error" };
  }

  const approved = grants.data.some(({ client }) => client.id === ChatGptPlugin.clientId);
  const row = permissions.data;
  if (!row) return { status: approved ? "reconnect" : "disconnected" };
  if (
    row.client_id !== ChatGptPlugin.clientId ||
    typeof row.book_name !== "string" ||
    !row.book_name.trim() ||
    typeof row.can_write !== "boolean" ||
    typeof row.can_manage_entries !== "boolean" ||
    typeof row.can_use_assets !== "boolean" ||
    typeof row.can_use_members !== "boolean" ||
    typeof row.may_manage_entries !== "boolean"
  ) {
    return { status: "error" };
  }

  // The RPC checks the client, Plus tier and current owner/editor membership here.
  // This is separate from the user's optional permission to modify entries.
  if (!approved || !row.may_manage_entries) return { status: "reconnect" };
  return {
    status: "connected",
    bookName: row.book_name,
    canWrite: row.can_write,
    canManage: row.can_manage_entries,
    canUseAssets: row.can_use_assets,
    canUseMembers: row.can_use_members,
  };
}
