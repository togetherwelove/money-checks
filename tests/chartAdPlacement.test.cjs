const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

test("chart has one stable ad outside paging and scrolling across month and scope changes", () => {
  const h = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: {
      useEffect() {},
      useMemo(factory, deps) {
        const ref = h.react.useRef();
        if (!ref.current || deps.some((value, index) => value !== ref.current.deps[index])) {
          ref.current = { deps, value: factory() };
        }
        return ref.current.value;
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@react-navigation/native": { useIsFocused: () => true },
    "src/components/ScreenLoadingOverlay.tsx": { ScreenLoadingOverlay: "LocalLoading" },
    "react-native": { View: "View", StyleSheet: { hairlineWidth: 1, create: (value) => value } },
    "../components/AppBannerAd": { AppBannerAd: "Ad", BannerAdSlot: "Slot" },
    "../components/chartScreen/ChartMonthPager": { ChartMonthPager: "Pager" },
    "../components/chartScreen/ChartMonthPageContent": { ChartMonthPageContent: "Page" },
  });
  const { ChartScreen } = load("src/screens/ChartScreen.tsx");
  const props = {
    tutorial: jsx("Tutorial", {}),
    showsBannerAd: true,
    renderScreenTitle: () => null,
    state: { currentChartMonth: { scope: "periodic", key: "2026-10" } },
  };
  const render = () => h.render(() => ChartScreen(props));
  const first = render();
  assert.equal(first.props.children[2], props.tutorial);
  const adSlot = first.props.children[0];
  const ad = adSlot.props.children;
  assert.equal(ad.type, "Ad");
  assert.equal(adSlot.props.style[0].flexShrink, 0);
  assert.equal(adSlot.props.style[0].position, undefined);
  assert.equal(adSlot.props.style[1].height, 51);
  assert.equal(first.props.children[1].type, "View");
  assert.equal(first.props.children[1].props.children[1].type, "Pager");
  assert.equal(first.props.children[1].props.children[1].props.showsBannerAd, undefined);
  props.state.currentChartMonth = { scope: "periodic", key: "2026-11" };
  assert.equal(render().props.children[0].props.children, ad);
  props.state.currentChartMonth = { scope: "all", key: "all" };
  const all = render();
  assert.equal(all.props.children[0].props.children, ad);
  assert.equal(all.props.children[1].type, "Page");
  assert.equal(all.props.children[1].props.showsBannerAd, undefined);
  props.showsBannerAd = false;
  assert.equal(render().props.children[0].props.children, null);
  props.reservesBannerAdSpace = true;
  const pendingAdSlot = render().props.children[0];
  assert.equal(pendingAdSlot.props.children, null);
  assert.equal(pendingAdSlot.props.style[1].height, adSlot.props.style[1].height);
  props.showsBannerAd = true;
  assert.equal(
    render().props.children[0].props.style[1].height,
    pendingAdSlot.props.style[1].height,
  );
  props.showsBannerAd = false;
  props.reservesBannerAdSpace = false;
  assert.equal(render().props.children[0].props.style[1], false);
  props.state.isLoadingChartEntries = true;
  assert.equal(render().props.children[2].type, "LocalLoading");
  props.state.isLoadingChartEntries = false;
  props.state.isLoadingTotalSummary = true;
  assert.equal(render().props.children[2].type, "LocalLoading");
  props.state.isLoadingTotalSummary = false;
  assert.equal(render().props.children[2], props.tutorial);
  props.state.chartLoadFailed = true;
  let retries = 0;
  props.state.retryChart = () => retries++;
  const failed = render();
  assert.equal(failed.props.children[2], null);
  const [retry, empty] = failed.props.children[1].props.children;
  assert.equal(empty.type, "View");
  retry.props.onPress();
  assert.equal(retries, 1);
  props.state.hasChartSnapshot = true;
  assert.equal(render().props.children[1].props.children[1].type, "Page");
});
