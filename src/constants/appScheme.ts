import recovery from "../../password-recovery.json";

export const AppScheme =
  process.env.EXPO_PUBLIC_APP_VARIANT === "development"
    ? recovery.developmentScheme
    : recovery.scheme;
