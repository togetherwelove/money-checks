const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } = require("node:fs");
const { basename, dirname, join } = require("node:path");
const { execute, compare } = require("./diagnostics.cjs");
const { root, limits, shaPattern } = require("./settings.cjs");

function extractBase(folder, base, install = false) {
  if (!shaPattern.test(base)) throw new Error("기준 커밋이 잘못되었습니다.");
  const archive = join(folder, "base.tar");
  const options = { cwd: root, timeout: limits.command, windowsHide: true };
  execFileSync("git", ["archive", "--format=tar", "--output=" + archive, base], options);
  execFileSync("tar", ["-xf", archive, "-C", folder], options);
  if (install) {
    const args = ["pnpm", "install", "--frozen-lockfile", "--ignore-scripts"];
    const windows = process.platform === "win32";
    execFileSync(
      windows ? "cmd.exe" : "corepack",
      windows ? ["/d", "/c", "corepack", ...args] : args,
      { ...options, cwd: folder, timeout: limits.check, stdio: "inherit" },
    );
  }
}

function runChecks(scope) {
  // Reuse installed packages only when the package inputs are unchanged.
  const dependencyChange = scope.changed.some((path) =>
    /^(package\.json$|pnpm-lock\.yaml$|patches\/|\.npmrc$)/.test(path),
  );
  const prefix = ".qa-";
  const temp = mkdtempSync(join(root, prefix));
  const selection = join(temp, "selection.json");
  const files = { lint: scope.lint, ...scope.types, tests: scope.tests };
  const results = [];
  let ready = false;
  try {
    writeFileSync(selection, JSON.stringify(scope));
    for (const [id, paths] of Object.entries(files)) {
      if (!paths.length) continue;
      try {
        const { total, skipped = 0, issues } = execute(id, paths, selection, root);
        let baseline = [];
        if (issues.length) {
          if (!ready) {
            extractBase(temp, scope.base, dependencyChange);
            ready = true;
          }
          const before = paths.filter((path) => existsSync(join(temp, path)));
          if (before.length) {
            const baseSelection = join(temp, "base-selection.json");
            writeFileSync(baseSelection, JSON.stringify({ types: { [id]: before } }));
            baseline = execute(id, before, baseSelection, temp).issues;
          }
        }
        const { added, existing } = compare(issues, baseline);
        const status = added.length
          ? "failed"
          : existing.length
            ? "existing"
            : skipped
              ? "gap"
              : "pass";
        results.push({ id, status, total, skipped, added, existing });
      } catch (error) {
        results.push({ id, status: "blocked", detail: error.message });
      }
    }
    return results;
  } finally {
    if (dirname(realpathSync(temp)) === realpathSync(root) && basename(temp).startsWith(prefix)) {
      rmSync(temp, { recursive: true, maxRetries: 3 });
    }
  }
}
module.exports = { runChecks, extractBase };
