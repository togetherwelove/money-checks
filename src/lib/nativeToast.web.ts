import { getToastUi } from "../constants/toast";

let activeToast: HTMLElement | undefined;
let dismissTimer: ReturnType<typeof setTimeout> | undefined;

export function showNativeToast(message: string) {
  activeToast?.remove();
  clearTimeout(dismissTimer);
  const ui = getToastUi();
  const toast = document.createElement("div");
  toast.setAttribute("role", "status");
  toast.textContent = message;
  Object.assign(toast.style, {
    position: "fixed",
    insetInline: "0",
    bottom: ui.bottomOffset + "px",
    maxWidth: "fit-content",
    marginInline: "auto",
    borderRadius: "0.75em",
    padding: "0.65em 1em",
    color: ui.textColor,
    backgroundColor: ui.backgroundColor,
    fontSize: ui.textSize + "px",
    opacity: String(ui.opacity),
    zIndex: "1000",
    pointerEvents: "none",
  });
  activeToast = toast;
  document.body.append(toast);
  dismissTimer = setTimeout(() => {
    toast.remove();
    activeToast = undefined;
  }, ui.durationMs);
}
