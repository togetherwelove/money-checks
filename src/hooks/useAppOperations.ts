import { useEffect, useState } from "react";
import type { Operations } from "../lib/operations/snapshot";
import { watchOperations } from "../lib/operations/watchOperations";
import { createCampaignSession } from "../lib/operations/campaignSession";
import { environment } from "../lib/operations/runtime";

export function useAppOperations() {
  const [settings, setSettings] = useState<Operations>();
  const [campaignSession] = useState(() => createCampaignSession(environment));
  useEffect(() => watchOperations(setSettings), []);
  return { settings, campaignSession };
}
