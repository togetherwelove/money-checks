const { execFileSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const { build } = require("../eas.json");

// Only the temporary .app downloaded by the macOS job is changed.
const app = process.argv[2];
const bundle = join(app, "main.jsbundle");
if (!existsSync(bundle)) throw new Error("Expected a release simulator app");

const env = { ...process.env, ...build.base.env, ...build["member-alignment"].env };
execFileSync(
  process.execPath,
  [
    require.resolve("expo/bin/cli"),
    "export:embed",
    "--platform",
    "ios",
    "--entry-file",
    env.ENTRY_FILE,
    "--dev",
    "false",
    "--bundle-output",
    bundle,
    "--assets-dest",
    app,
  ],
  { env, stdio: "inherit" },
);
