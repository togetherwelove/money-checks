import { PromotionConfig as Config } from "../../constants/appPromotions";
import { subscribeInForeground } from "../foregroundChannel";
import { readGuideCache } from "./guideCache";
import { environment } from "./runtime";
import { fetchOperations, offlineOperations, type Operations } from "./snapshot";

export function watchOperations(onChange: (value: Operations) => void) {
  let current: Operations | undefined;
  let cache = readGuideCache();

  function publish(next: Operations) {
    // Refresh or retire existing startup campaigns, never open a new popup mid-session.
    if (current) {
      const previous = current.campaigns;
      next.campaigns = next.campaigns.filter(
        (item) =>
          item.placement !== "launch_popup" ||
          previous.some(
            (old) => old.placement === item.placement && old.campaignId === item.campaignId,
          ),
      );
    }
    current = next;
    cache = next.cache;
    onChange(next);
  }

  function retireExpired() {
    if (!current || current.refreshAt > Date.now()) return;
    const now = Date.now() + current.clockOffset;
    const campaigns = current.campaigns.filter((item) => item.endsAt === null || now < item.endsAt);
    if (campaigns.length < current.campaigns.length) publish({ ...current, campaigns });
  }

  return subscribeInForeground(Config.revisionTable, (channel, isCurrent) => {
    let request: AbortController | undefined;
    let deadline: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setTimeout>;
    let started = false;
    let needsRefresh = false;

    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(refresh, delay);
    }
    function refresh() {
      if (!isCurrent()) return;
      started = true;
      if (request) {
        needsRefresh = true;
        return;
      }
      retireExpired();
      const controller = new AbortController();
      request = controller;
      const finish = (next: Operations) => {
        if (!isCurrent() || request !== controller) return;
        request = undefined;
        clearTimeout(deadline);
        publish(next);
        schedule(
          needsRefresh ? Config.revisionDebounceMs : Math.max(0, next.refreshAt - Date.now()),
        );
        needsRefresh = false;
      };
      const fallback = () => finish(offlineOperations(cache));
      deadline = setTimeout(() => {
        controller.abort();
        fallback();
      }, Config.requestTimeoutMs);
      void fetchOperations(controller.signal, cache).then(finish, fallback);
    }

    // Subscribe before fetching to avoid a gap. Don't wait on networks that block WebSockets.
    retireExpired();
    schedule(Config.subscriptionWaitMs);
    channel
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: Config.revisionTable,
          filter: `environment=eq.${environment}`,
        },
        ({ new: row }) => {
          if (!isCurrent() || row.revision === current?.revision) return;
          if (request) needsRefresh = true;
          else schedule(Config.revisionDebounceMs);
        },
      )
      .subscribe((status) => {
        if (!isCurrent() || status !== "SUBSCRIBED") return;
        if (started) schedule(Config.revisionDebounceMs);
        else {
          clearTimeout(timer);
          refresh();
        }
      });

    return () => {
      clearTimeout(timer);
      clearTimeout(deadline);
      request?.abort();
    };
  });
}
