import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Mask, Rect } from "react-native-svg";
import { FixedColors } from "../../constants/fixedColors";
import { TutorialUi as Ui } from "../../constants/screenTutorial";
import { useTutorialTarget } from "../../hooks/useTutorialTarget";
import type { TutorialTarget } from "../../lib/tutorialTargets";

type Props = {
  target: TutorialTarget;
  footerHeight: number;
  onSkip: () => void;
  children: ReactNode;
};

export function TutorialSpotlight({ target, footerHeight, onSkip, children }: Props) {
  const { root, onLayout, frame, layout } = useTutorialTarget(target, footerHeight);
  const hole = layout?.hole;
  return (
    <View
      ref={root}
      collapsable={false}
      style={StyleSheet.absoluteFill}
      onLayout={onLayout}
      accessibilityViewIsModal
      onAccessibilityEscape={onSkip}
    >
      {frame && layout ? (
        <>
          <Svg
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            width={frame.width}
            height={frame.height}
          >
            <Defs>
              <Mask
                id="tutorial"
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={frame.width}
                height={frame.height}
              >
                <Rect width={frame.width} height={frame.height} fill={FixedColors.white} />
                {hole && <Rect {...hole} rx={Ui.highlightRadius} fill={FixedColors.black} />}
              </Mask>
            </Defs>
            <Rect
              width={frame.width}
              height={frame.height}
              fill={FixedColors.black}
              opacity={Ui.dimOpacity}
              mask="url(#tutorial)"
            />
            {hole && (
              <Rect
                {...hole}
                rx={Ui.highlightRadius}
                fill="none"
                stroke={FixedColors.white}
                strokeWidth={Ui.highlightStroke}
              />
            )}
          </Svg>
          <View style={[styles.area, layout.area]}>{children}</View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: "absolute", alignItems: "center" },
});
