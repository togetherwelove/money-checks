const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

for (const showAnnualReportDownload of [false, true]) {
  test(
    "all menu groups preserve destinations, action IDs and report visibility (report=" +
      showAnnualReportDownload +
      ")",
    () => {
      const { buildAllMenuSections, getAppMenuItemId } = modules({})("src/lib/menuItems.ts");
      const sections = buildAllMenuSections({ showAnnualReportDownload });
      const items = sections.flatMap((section) => section.items);
      assert.deepEqual(
        Array.from(
          items.filter((item) => "targetScreen" in item),
          (item) => item.targetScreen,
        ).sort(),
        ["account", "app-settings", "help", "notification-settings", "share"],
      );
      assert.equal(
        items.filter((item) => item.action === "annual-report-download").length,
        Number(showAnnualReportDownload),
      );
      assert.equal(sections.length, showAnnualReportDownload ? 4 : 3);
      assert.equal(items.find((item) => item.targetScreen === "help").label, "도움말·지원");
      assert.ok(items.some((item) => item.action === "contact-support"));
      assert.deepEqual(
        Array.from(sections, (section) => section.label),
        ["내 계정", ...(showAnnualReportDownload ? ["가계부"] : []), "설정", "이용 및 지원"],
      );
      assert.ok(sections.every((section) => section.items.length > 0));
      for (const item of items) {
        assert.equal(getAppMenuItemId(item), item.targetScreen ?? item.action);
        assert.ok(item.label);
        if (item.action === "annual-report-download") assert.equal(item.icon, "microsoft-excel");
        else assert.ok(item.icon);
      }
    },
  );
}

test("outdated remote menu guidance is replaced without overriding current instructions", () => {
  const load = modules();
  const { resolveGuides } = load("src/lib/operations/guides.ts");
  const { tutorialSteps } = load("src/lib/operations/tutorial.ts");
  const guides = (body) =>
    resolveGuides([
      {
        kind: "faq",
        enabled: true,
        section: "summary-settings",
        item_key: "customize",
        title: "분류",
        body,
      },
      { kind: "tutorial", enabled: true, section: "all-menu", item_key: "categories", body },
    ]);
  for (const body of [
    "메뉴에서 ‘분류 관리’를 열면…",
    "‘분류 추가·순서 변경’을 누르면…",
    "‘자동 정렬’이 보이면 눌러서 끈 뒤 옮겨 주세요.",
  ]) {
    const { faq, tutorial } = guides(body);
    assert.match(faq[0].items[0].answer, /길게.*‘자동 정렬’을 켜면.*내가 자주 쓴.*끄면/);
    assert.deepEqual(
      Array.from(tutorialSteps(tutorial, { screen: "all-menu" }), (step) => step.target),
      ["sharing"],
    );
  }
  const current = "분류 관리는 내역 등록 화면에서 할 수 있어요.";
  assert.equal(guides(current).faq[0].items[0].answer, current);
});
