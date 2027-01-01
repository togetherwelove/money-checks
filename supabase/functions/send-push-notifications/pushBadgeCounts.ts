const BADGE_LOOKUP_TIMEOUT_MS = 2_000;
const BADGE_COUNT_VIEW = "push_notification_badge_counts";

export type PushDeviceTokenRow = {
  user_id: string;
  expo_push_token: string;
  platform: "android" | "ios";
};

type BadgeQuery = {
  select(columns: string): {
    in(column: string, ids: string[]): {
      abortSignal(signal: AbortSignal): PromiseLike<{
        data: { user_id: string; unread_count: number | string }[] | null;
        error: unknown;
      }>;
    };
  };
};

// A missing badge leaves the current iOS count intact. Only a confirmed zero clears it.
export async function fetchPushBadgeCounts(
  client: { from(table: string): unknown },
  devices: readonly PushDeviceTokenRow[],
) {
  const users = new Set<string>();
  for (const device of devices) {
    if (device.platform === "ios") users.add(device.user_id);
  }
  if (users.size === 0) return;

  try {
    const { data, error } = await (client.from(BADGE_COUNT_VIEW) as BadgeQuery)
      .select("user_id, unread_count")
      .in("user_id", [...users])
      .abortSignal(AbortSignal.timeout(BADGE_LOOKUP_TIMEOUT_MS));
    if (error || !Array.isArray(data)) return;

    const counts = new Map<string, number>();
    for (const { user_id, unread_count } of data) {
      const count = typeof unread_count === "string" && /^\d+$/.test(unread_count)
        ? Number(unread_count)
        : unread_count;
      if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) {
        counts.set(user_id, count);
      }
    }
    return counts;
  } catch {
    // A timeout or connection error must not block the notification itself.
    return;
  }
}
