export function getRevenueCatPublicApiKey(): string {
  const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_WEB_API_KEY?.trim();
  return apiKey?.startsWith("rcb_") ? apiKey : "";
}
