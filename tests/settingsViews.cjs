const React = require("react");
const { modules } = require("./annualReportHelpers.cjs");

const native = {
  Pressable: "Pressable",
  Switch: "Switch",
  Text: "Text",
  TextInput: "TextInput",
  View: "View",
  StyleSheet: { create: (styles) => styles, hairlineWidth: 0.5 },
};

function loadSettings(overrides = {}, platform) {
  return modules(
    {
      react: React,
      "array-move": require("array-move"),
      "react/jsx-runtime": require("react/jsx-runtime"),
      "react-native": native,
      "@expo/vector-icons/MaterialCommunityIcons": "ExcelIcon",
      "src/components/AppIcons.ios.tsx": { Feather: "Icon", MaterialCommunityIcons: "AssetIcon" },
      "src/components/AppIcons.tsx": { Feather: "Icon", MaterialCommunityIcons: "AssetIcon" },
      "src/components/KeyboardAwareScrollView.tsx": { KeyboardAwareScrollView: "Scroll" },
      "src/components/AppFooterContentInset.tsx": { AppFooterContentInset: "Inset" },
      "src/lib/nativeToast.ts": { showNativeToast() {} },
      ...overrides,
    },
    {},
    platform,
  );
}

// Render through the real row and group components down to the native test doubles.
function renderTree(element) {
  if (Array.isArray(element)) return Array.from(element, renderTree);
  if (!React.isValidElement(element)) return element;
  if (typeof element.type === "function") return renderTree(element.type(element.props));
  return {
    type: element.type,
    props: { ...element.props, children: renderTree(element.props.children) },
  };
}

function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  if (!element?.props) return [];
  return [element, ...nodes(element.props.children)];
}

module.exports = { native, loadSettings, renderTree, nodes };
