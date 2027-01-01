import { type PropsWithChildren, useLayoutEffect } from "react";
import { Keyboard, Modal, type ModalProps, StyleSheet } from "react-native";
import { type Edges, SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getAppColors } from "../constants/colors";
import { AppModalOrientations } from "../constants/modal";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { AdaptivePage } from "./AdaptivePage";

// Modal inputs own the keyboard; the background composer stays at rest.
export function ComposerBlockingModal({
  overlayEdges,
  ...props
}: ModalProps & { overlayEdges?: Edges }) {
  useLayoutEffect(() => {
    if (props.visible === false) return;
    Keyboard.dismiss();
  }, [props.visible]);
  return (
    <Modal supportedOrientations={AppModalOrientations} {...props}>
      {props.transparent ? (
        <Overlay edges={overlayEdges}>{props.children}</Overlay>
      ) : (
        props.children
      )}
    </Modal>
  );
}

// A full-window preview opened from a sheet must not inherit the sheet's insets.
function Overlay({ children, edges }: PropsWithChildren<{ edges?: Edges }>) {
  useAppTheme();
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={edges} style={getStyles().overlay}>
        <AdaptivePage size="viewport">{children}</AdaptivePage>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({ overlay: { flex: 1, backgroundColor: getAppColors().overlay } }),
);
