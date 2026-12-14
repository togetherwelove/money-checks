import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expoCli = fileURLToPath(import.meta.resolve("expo/bin/cli"));
const verboseFlag = "--verbose";
const args = process.argv.slice(2);
const environment = {
  ...process.env,
  APP_VARIANT: "development",
  EXPO_PUBLIC_APP_VARIANT: "development",
  EXPO_PUBLIC_VERBOSE_LOGS: args.includes(verboseFlag) ? "1" : "0",
  EXPO_NO_DOTENV: "0",
};

const expoArgs = args.filter((arg) => arg !== verboseFlag);
const result = spawnSync(process.execPath, [expoCli, "start", "--dev-client", ...expoArgs], {
  cwd: projectRoot,
  env: environment,
  stdio: "inherit",
});

if (result.error) throw result.error;
if (args.includes("--help") || args.includes("-h")) {
  console.log(`  pnpm start ${verboseFlag}    Show ledger timings and ad events`);
}
process.exit(result.status ?? 1);
