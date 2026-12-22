const { execFileSync } = require("node:child_process");
const { readFileSync, lstatSync } = require("node:fs");
const { join } = require("node:path");
const { root, shaPattern, limits } = require("./settings.cjs");
const { references, relevant } = require("./references.cjs");
const { selectChecks } = require("./impact.cjs");

function git(...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    timeout: limits.command,
    maxBuffer: limits.buffer,
  });
}

function changes(base, head) {
  if (![base, head].every((sha) => shaPattern.test(sha)))
    throw new Error("커밋 번호가 잘못되었습니다.");
  const [revision, ...parents] = git("rev-list", "-1", "--parents", "HEAD").trim().split(" ");
  if (revision === head && !process.env.GITHUB_ACTIONS) {
    base = git("merge-base", base, head).trim();
  } else if (parents.length !== 2 || parents[0] !== base || parents[1] !== head) {
    throw new Error("검사 대상과 병합 커밋이 다릅니다. 최신 PR을 다시 검사하세요.");
  }
  const changed = git("diff", "--no-renames", "--name-only", "-z", base, revision, "--")
    .split("\0")
    .filter(Boolean);
  const files = Object.create(null);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (const file of git("ls-files", "-z", "--cached").split("\0")) {
    if (!relevant.test(file)) continue;
    const path = join(root, file);
    if (!lstatSync(path).isFile()) throw new Error("일반 파일만 검사할 수 있습니다.");
    const source = /\.[cm]?[jt]sx?$/.test(file) ? decoder.decode(readFileSync(path)) : "";
    files[file] = { refs: references(file, source) };
  }
  return { ...selectChecks(changed, files), base, head };
}
module.exports = { changes, git };
