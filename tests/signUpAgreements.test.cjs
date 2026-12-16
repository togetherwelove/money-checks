const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, renderTree, nodes, native } = require("./settingsViews.cjs");

test("agreement labels toggle one checkbox each and document links never grant consent", async () => {
  const h = hooks(),
    opened = [],
    alerts = [];
  const load = loadSettings({
    react: { ...require("react"), ...h.react },
    "react-native": {
      ...native,
      Linking: {
        async openURL(url) {
          opened.push(url);
          throw Error("offline");
        },
      },
    },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => alerts.push(message) },
    "src/components/ActionButton.tsx": { ActionButton: "Action" },
  });
  const { LegalLinks } = load("src/constants/legal.ts");
  const { EmailAuthCopy } = load("src/constants/emailAuth.ts");
  const { useSignUpAgreements } = load("src/hooks/useSignUpAgreements.ts");
  const { EmailSignUpAgreementCard } = load(
    "src/components/authScreen/EmailSignUpAgreementCard.tsx",
  );
  const render = () =>
    h.render(() => {
      const agreements = useSignUpAgreements();
      const tree = nodes(
        renderTree(EmailSignUpAgreementCard({ agreements, onNext() {}, onBack() {} })),
      );
      const controls = (role) =>
        tree.filter((n) => n.props.accessibilityRole === role).map((n) => n.props);
      const next = tree.find((n) => n.props.label === EmailAuthCopy.signUp.agreementNextAction);
      return { check: controls("checkbox"), links: controls("link"), next: next.props, agreements };
    });
  const initial = render();
  assert.equal(initial.check.length, 3);
  assert.ok(initial.check.every((c) => c.accessibilityLabel && !c.accessibilityState.checked));
  assert.equal(new Set(initial.links.map((l) => l.accessibilityLabel)).size, 2);
  initial.links.forEach((link) => link.onPress());
  await new Promise(setImmediate);
  assert.deepEqual(opened, [LegalLinks.termsOfUseUrl, LegalLinks.privacyPolicyUrl]);
  assert.deepEqual(alerts, [EmailAuthCopy.legalLinkError, EmailAuthCopy.legalLinkError]);
  assert.equal(render().next.disabled, true);
  render().check[1].onPress();
  assert.equal(render().next.disabled, true);
  render().check[2].onPress();
  assert.equal(render().next.disabled, false);
  assert.equal(render().check[0].accessibilityState.checked, true);
  render().check[0].onPress();
  assert.ok(render().check.every((c) => !c.accessibilityState.checked));
  render().check[0].onPress();
  assert.ok(render().check.every((c) => c.accessibilityState.checked));
  render().agreements.reset();
  assert.ok(render().check.every((c) => !c.accessibilityState.checked));
  h.unmount();
});
