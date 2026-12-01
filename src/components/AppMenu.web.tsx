import type { MenuAction, MenuComponentProps, MenuComponentRef } from "@react-native-menu/menu";
import { forwardRef, useImperativeHandle, useRef } from "react";
import { View } from "react-native";
import { getAppColors } from "../constants/colors";

export type { MenuAction, NativeActionEvent } from "@react-native-menu/menu";

export const MenuView = forwardRef<MenuComponentRef, MenuComponentProps>(function MenuView(
  {
    actions,
    children,
    onCloseMenu,
    onOpenMenu,
    onPressAction,
    shouldOpenOnLongPress,
    style,
    testID,
    title,
  },
  ref,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const colors = getAppColors();
  const show = () => {
    if (!dialog.current || dialog.current.open || actions.length === 0) return;
    dialog.current.showModal();
    onOpenMenu?.();
  };
  useImperativeHandle(ref, () => ({ show }));
  const renderActions = (items: MenuAction[]) =>
    items
      .filter((action) => !action.attributes?.hidden)
      .map((action) =>
        action.subactions?.length ? (
          <details key={action.id ?? action.title}>
            <summary>{action.title}</summary>
            {renderActions(action.subactions)}
          </details>
        ) : (
          <button
            key={action.id ?? action.title}
            type="button"
            disabled={action.attributes?.disabled}
            style={{
              display: "block",
              width: "100%",
              padding: "0.65em",
              fontSize: "1rem",
              textAlign: "left",
            }}
            onClick={() => {
              if (!action.attributes?.keepsMenuPresented) dialog.current?.close();
              onPressAction?.({ nativeEvent: { event: action.id ?? action.title } });
            }}
          >
            {action.state === "on" ? "✓ " : ""}
            {action.title}
            {action.subtitle && <small style={{ display: "block" }}>{action.subtitle}</small>}
          </button>
        ),
      );

  return (
    <View style={style} testID={testID}>
      <div
        style={{ display: "contents" }}
        onClickCapture={(event) => {
          if (shouldOpenOnLongPress || actions.length === 0) return;
          event.stopPropagation();
          show();
        }}
        onContextMenu={(event) => {
          if (!actions.length) return;
          event.preventDefault();
          show();
        }}
        onKeyDown={(event) => {
          if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
          event.preventDefault();
          show();
        }}
      >
        {children}
      </div>
      <dialog
        ref={dialog}
        aria-label={title || "메뉴"}
        style={{ maxWidth: "90vw", background: colors.background, borderRadius: "1em" }}
        onClose={onCloseMenu}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {title && <strong>{title}</strong>}
        {renderActions(actions)}
        <button type="button" onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </dialog>
    </View>
  );
});
