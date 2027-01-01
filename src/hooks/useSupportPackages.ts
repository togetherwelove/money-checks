import { useEffect, useState } from "react";

import type { SupportPackageIdentifier } from "../constants/support";
import { logAppError } from "../lib/logAppError";
import {
  type SupportPackageSnapshot,
  loadSupportSnapshot,
  purchaseSupportPackage,
} from "../lib/subscription/supportClient";

type SupportPackagesState = {
  isLoading: boolean;
  packages: SupportPackageSnapshot[];
  purchasePackage: (identifier: SupportPackageIdentifier) => Promise<void>;
};

const emptyPackages: SupportPackageSnapshot[] = [];

export function useSupportPackages(userId: string, visible: boolean): SupportPackagesState {
  const [result, setResult] = useState<{ userId: string; packages: SupportPackageSnapshot[] }>();

  useEffect(() => {
    if (!visible) {
      setResult(undefined);
      return;
    }
    let active = true;
    void loadSupportSnapshot(userId).then(
      ({ packages }) => {
        if (active) setResult({ userId, packages });
      },
      (error) => {
        if (!active) return;
        setResult({ userId, packages: emptyPackages });
        logAppError("SupportPackages", error, { step: "load_support_packages", userId });
      },
    );
    return () => {
      active = false;
    };
  }, [userId, visible]);

  const packages = visible && result?.userId === userId ? result.packages : undefined;
  return {
    isLoading: !packages,
    packages: packages ?? emptyPackages,
    purchasePackage: async (identifier) => {
      await purchaseSupportPackage(userId, identifier);
    },
  };
}
