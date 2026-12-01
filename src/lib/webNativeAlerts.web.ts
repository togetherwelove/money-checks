import { Alert } from "react-native";

export function installWebNativeAlerts() {
  Alert.alert = (title, message, buttons, options) => {
    const dialog = document.createElement("dialog");
    const heading = document.createElement("strong");
    const label = title ?? "알뜰";
    heading.textContent = label;
    const description = document.createElement("p");
    description.textContent = message ?? "";
    description.style.whiteSpace = "pre-wrap";
    dialog.setAttribute("aria-label", label);
    dialog.append(heading, description);
    for (const action of buttons?.length ? buttons : [{ text: "확인" }]) {
      const button = document.createElement("button");
      button.textContent = action.text ?? "확인";
      button.onclick = () => {
        dialog.close();
        action.onPress?.();
      };
      dialog.append(button);
    }
    dialog.oncancel = (event) => {
      if (!options?.cancelable) event.preventDefault();
      else options.onDismiss?.();
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  };
}
