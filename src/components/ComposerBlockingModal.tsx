import { type PropsWithChildren, useLayoutEffect } from "react";
import { Keyboard, Modal, type ModalProps, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getAppColors } from "../constants/colors";
import { AppModalOrientations } from "../constants/modal";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { AdaptivePage } from "./AdaptivePage";

// Modal inputs own the keyboard; the background composer stays at rest.
export function ComposerBlockingModal(props: ModalProps) {
  useLayoutEffect(() => {
    if (props.visible === false) return;
    Keyboard.dismiss();
  }, [props.visible]);
  return (
    <Modal supportedOrientations={AppModalOrientations} {...props}>
      {props.transparent ? <Overlay>{props.children}</Overlay> : props.children}
    </Modal>
  );
}

// A full-window preview opened from a sheet must not inherit the sheet's insets.
function Overlay({ children }: PropsWithChildren) {
  useAppTheme();
  return (
    <SafeAreaProvider>
      <SafeAreaView style={getStyles().overlay}>
        <AdaptivePage size="viewport">{children}</AdaptivePage>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({ overlay: { flex: 1, backgroundColor: getAppColors().overlay } }),
);
