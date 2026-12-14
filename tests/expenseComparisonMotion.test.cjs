const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function mount() {
  const state = hooks();
  const timings = [];
  let reduceListener;
  const load = modules({
    react: state.react,
    "react-native": {
      Animated: {
        Value: class {
          constructor(value) {
            this.value = value;
          }
          setValue(value) {
            this.value = value;
          }
        },
        timing: (progress, options) => ({
          start: () => timings.push({ from: progress.value, ...options }),
        }),
      },
      Easing: { inOut: (easing) => easing, quad: (value) => value * value },
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => false,
        addEventListener: (name, listener) => {
          assert.equal(name, "reduceMotionChanged");
          reduceListener = listener;
          return {
            remove: () => {
              reduceListener = undefined;
            },
          };
        },
      },
    },
  });
  const { useExpenseComparisonMotion } = load("src/hooks/useExpenseComparisonMotion.ts");
  return {
    show: (active = true) => state.render(() => useExpenseComparisonMotion(active)),
    timings,
    listener: () => reduceListener,
    unmount: state.unmount,
  };
}

test("a second tap reverses the running zoom at its current position", () => {
  const ui = mount();
  const initial = ui.show();
  assert.equal(initial.expanded, false);
  assert.equal(initial.progress.value, 0);
  initial.toggleZoom();
  assert.equal(ui.show().expanded, true);
  initial.progress.setValue(0.4);
  initial.toggleZoom();
  const restored = ui.show();
  assert.equal(restored.expanded, false);
  assert.equal(restored.progress, initial.progress);
  assert.deepEqual(
    ui.timings.map(({ from, toValue }) => [from, toValue]),
    [
      [0, 1],
      [0.4, 0],
    ],
  );
  assert.ok(
    ui.timings.every(({ duration, useNativeDriver }) => duration === 350 && !useNativeDriver),
  );
  ui.unmount();
  assert.equal(ui.listener(), undefined);
});

test("reduced motion applies both tap directions immediately and inactive charts ignore taps", async () => {
  const ui = mount();
  const { progress, toggleZoom } = ui.show();
  toggleZoom();
  progress.setValue(0.3);
  ui.listener()(true);
  await Promise.resolve();
  assert.equal(progress.value, 1);
  ui.show().toggleZoom();
  assert.equal(progress.value, 0);
  ui.show().toggleZoom();
  assert.equal(progress.value, 1);
  assert.equal(ui.timings.length, 1);
  ui.show(false).toggleZoom();
  assert.equal(ui.listener(), undefined);
  assert.equal(ui.show(false).expanded, true);
  assert.equal(progress.value, 1);
  ui.unmount();
});

test("leaving the analysis tab settles the zoom and releases the accessibility listener", () => {
  const ui = mount();
  const { progress, toggleZoom } = ui.show();
  toggleZoom();
  progress.setValue(0.45);
  ui.show(false);
  assert.equal(progress.value, 1);
  assert.equal(ui.listener(), undefined);
  const resumed = ui.show();
  assert.equal(resumed.expanded, true);
  resumed.toggleZoom();
  assert.equal(ui.timings.at(-1).toValue, 0);
  ui.unmount();
  assert.equal(ui.listener(), undefined);
});
