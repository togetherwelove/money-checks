import { SectionLayout } from "./layout";
import { AppFontSize, AppLineHeight } from "./typography";
export const MenuDesign = {
  horizontalPadding: SectionLayout.horizontalPadding,
  verticalPadding: 12,
  titleFontSize: AppFontSize.body,
  titleLineHeight: AppLineHeight.body,
  bodyFontSize: AppFontSize.body,
  bodyLineHeight: AppLineHeight.body,
  descriptionFontSize: AppFontSize.caption,
  descriptionLineHeight: AppLineHeight.caption,
  controlIconSize: 16,
  fontWeight: "700",
} as const;
