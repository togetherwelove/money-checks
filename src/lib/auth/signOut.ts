import { removeStoredPushDeviceToken } from "../notifications/pushDeviceTokens";
import { signOutSubscriptionClient } from "../subscription/subscriptionClient";
import { supabase } from "../supabase";

export async function signOutFromApp(scope: "global" | "local" = "global"): Promise<void> {
  if (typeof supabase.auth.getSession === "function") {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user.id) {
      await removeStoredPushDeviceToken(session.user.id).catch(() => undefined);
    }
  }

  const { error } = await supabase.auth.signOut({ scope });

  if (error) {
    throw error;
  }

  await signOutSubscriptionClient().catch(() => undefined);
}
