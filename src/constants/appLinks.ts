import recovery from "../../password-recovery.json";
import { AppScheme } from "./appScheme";

export const AppLinks = {
  homepageUrl: "https://cafe.naver.com/alttlemoneybook",
  passwordResetSchemeUrl: `${AppScheme}://${recovery.path.slice(1)}`,
  passwordResetUrl: `https://${recovery.host}${recovery.path}`,
} as const;
