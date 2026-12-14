#!/usr/bin/env bash
set -euo pipefail

app="${1:?Pass the iOS Simulator .app path}"
results="$PWD/maestro/results"
mkdir -p "$results"
export PATH="$HOME/.maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1

# A prebooted device can shut down while the macOS worker is starting.
device=$(xcrun simctl list devices available --json | node -e '
  const { execFileSync } = require("node:child_process");
  const { devices } = JSON.parse(require("fs").readFileSync(0, "utf8"));
  const isPhone = item => item.name.startsWith("iPhone");
  const [runtime, models] = Object.entries(devices).find(([, list]) => list.some(isPhone)) ?? [];
  const phone = models?.find(isPhone);
  if (!phone) throw Error("No iPhone simulator available");
  console.error("Simulator:", phone.name, runtime);
  process.stdout.write(execFileSync("xcrun", [
    "simctl", "create", phone.name, phone.deviceTypeIdentifier, runtime,
  ]));
')

finish() {
  if [[ "$?" != 0 ]]; then
    xcrun simctl io "$device" screenshot "$results/failure.png" || true
  fi
  xcrun simctl shutdown "$device" || true
  xcrun simctl delete "$device" || true
}
trap finish EXIT
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device"
xcrun simctl ui "$device" appearance light
xcrun simctl install "$device" "$app"
maestro --version
for content_size in large extra-extra-extra-large; do
  echo "iOS text size: $content_size"
  xcrun simctl ui "$device" content_size "$content_size"
  maestro --device "$device" test --test-output-dir "$results/$content_size" \
    maestro/flows/ios-member-alignment.yml
done
