import type { SupportPackageIdentifier } from "../../constants/support";

export type SupportPackageSnapshot = {
  identifier: SupportPackageIdentifier;
  priceLabel: string | null;
};

export async function loadSupportSnapshot(_appUserId: string): Promise<{
  packages: SupportPackageSnapshot[];
}> {
  return { packages: [] };
}

export async function purchaseSupportPackage(
  _appUserId: string,
  _identifier: SupportPackageIdentifier,
): Promise<void> {
  throw new Error("웹에서는 후원 결제를 이용할 수 없어요.");
}
