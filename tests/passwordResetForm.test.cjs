const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function resetForm() {
  const harness = hooks();
  const observers = new Set();
  const load = modules({
    react: harness.react,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": {
      AppState: {
        addEventListener(_, fn) {
          observers.add(fn);
          return { remove: () => observers.delete(fn) };
        },
      },
      StyleSheet: { create: (value) => value },
      Text: "Text",
      View: "View",
      TextInput: "TextInput",
    },
    "../../constants/colors": { getAppColors: () => ({}) },
    "../../constants/uiStyles": {
      getActionSurfaceStyle: () => ({}),
      getFormInputTextStyle: () => ({}),
      getFormLabelTextStyle: () => ({}),
    },
    "../ActionButton": { ActionButton: "Button" },
    "../TextLinkButton": { TextLinkButton: "Link" },
    "./PasswordRequirementChecklist": {
      PasswordRequirementChecklist: "Checklist",
      PasswordConfirmationRequirement: "Confirmation",
    },
  });
  return { harness, observers, load };
}

test("a reset request turns into link instructions, with no verification field", () => {
  const { harness, load } = resetForm();
  const { PasswordResetRequestCard } = load(
    "src/components/authScreen/PasswordResetRequestCard.tsx",
  );
  const email = "person@example.test";
  const actions = [];
  function render(sent, disabled) {
    return harness.render(
      () =>
        PasswordResetRequestCard({
          email,
          disabled,
          onSubmit: () => actions.push("resend"),
          onEditEmail: sent ? () => actions.push("edit") : undefined,
        }).props.children,
    );
  }
  assert.equal(render(false, false)[1].props.children[1].props.keyboardType, "email-address");
  const [message, address, resend, edit] = render(true, true);
  assert.equal(address.type, "Text");
  assert.equal(address.props.children, email);
  assert.match(message.props.children, /비밀번호 재설정하기/);
  assert.doesNotMatch(message.props.children, /인증 코드|자리/);
  assert.ok(resend.props.disabled);
  assert.ok(!edit.props.disabled);
  const available = render(true, false)[2];
  assert.ok(!available.props.disabled);
  available.props.onPress();
  edit.props.onPress();
  assert.deepEqual(actions, ["resend", "edit"]);
  harness.unmount();
});

test("password entry validates both fields and hides revealed values without losing input in the background", () => {
  const { harness, observers, load } = resetForm();
  const { NewPasswordCard } = load("src/components/authScreen/NewPasswordCard.tsx");
  const submitted = [];
  function render() {
    return harness.render(() => {
      const root = NewPasswordCard({
        submitting: false,
        onSubmit: (value) => submitted.push(value),
      });
      const [first, , second, , submit] = root.props.children;
      const [password, confirm] = [first, second].map((node) => {
        const [header, field] = node.type(node.props).props.children;
        return { ...field.props, toggle: header.props.children[1].props.onPress };
      });
      return { password, confirm, submit: submit.props };
    });
  }
  const strong = "ValidSecret7";
  assert.ok(render().submit.disabled);
  for (const weak of ["Aa1", "nouppercase1", "NOLOWERCASE1", "MissingDigit"]) {
    render().password.onChangeText(weak);
    render().confirm.onChangeText(weak);
    assert.ok(render().submit.disabled);
  }
  render().password.onChangeText(strong);
  assert.ok(render().submit.disabled);
  render().confirm.onChangeText(strong);
  assert.equal(render().submit.disabled, false);
  assert.ok(render().password.secureTextEntry);
  render().password.toggle();
  assert.equal(render().password.secureTextEntry, false);
  assert.ok(render().confirm.secureTextEntry);
  observers.forEach((fn) => fn("background"));
  assert.ok(render().password.secureTextEntry);
  assert.equal(render().password.value, strong);
  assert.equal(render().confirm.value, strong);
  assert.equal(observers.size, 0);
  render().submit.onPress();
  assert.deepEqual(submitted, [strong]);
  harness.unmount();
});
