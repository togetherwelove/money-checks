const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } = require("node:fs");
const { basename, dirname, join } = require("node:path");
const { paths, limits } = require("./settings.cjs");

function revision() {
  return execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: paths.project,
    windowsHide: true,
    encoding: "utf8",
    timeout: limits.command,
  }).trim();
}

function diagnostics(text) {
  const groups = new Map();
  const pattern = /^(.+?)\(\d+,\d+\): error (TS\d+:.*(?:\r?\n[ \t]+.*)*)/gm;
  for (const [, name, message] of text.matchAll(pattern)) {
    const file = name.replaceAll("\\", "/");
    // TypeScript prints literal unions in discovery order, which varies by entry point.
    const key =
      file +
      " " +
      message
        .replace(/\s+/g, " ")
        .replace(/"[^"]+"(?: \| "[^"]+")+/g, (value) => value.split(" | ").sort().join(" | "));
    groups.set(key, file);
  }
  return groups;
}

// Compare only failing source files, using the same compiler and installed packages.
// Git supplies source text only. No checkout, application launch or package install.
function compareTypes(folder, os, log, commit, command) {
  const found = diagnostics(log);
  const files = [...new Set(found.values())];
  if (!files.length || !commit || !files.every((file) => file.startsWith("src/"))) return false;
  const temp = mkdtempSync(join(folder, "base-"));
  const options = {
    cwd: paths.project,
    windowsHide: true,
    timeout: limits.command,
    maxBuffer: limits.buffer,
  };
  try {
    const archive = execFileSync(
      "git",
      ["archive", "--format=tar", commit, "--", "src", "tsconfig.json"],
      options,
    );
    execFileSync("tar.exe", ["-x", "-f", "-", "-C", temp], { ...options, input: archive });
    if (files.some((file) => !existsSync(join(temp, file)))) return false;
    const selection = join(temp, "targets.json");
    writeFileSync(selection, JSON.stringify({ types: { [os]: files } }));
    const base = command(process.execPath, [join(__dirname, "platform.cjs"), os, selection], {
      cwd: temp,
      timeout: limits.checks,
    });
    writeFileSync(join(folder, os + "-base.log"), base.log);
    const known = diagnostics(base.log);
    if (base.blocked || (!base.ok && !known.size)) throw new Error("비교 검사 실패");
    return [...found.keys()].every((key) => known.has(key));
  } finally {
    if (
      dirname(realpathSync(temp)) === realpathSync(folder) &&
      basename(temp).startsWith("base-")
    ) {
      rmSync(temp, { recursive: true, maxRetries: 3 });
    }
  }
}

module.exports = { diagnostics, compareTypes, revision };
