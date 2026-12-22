const { existsSync, globSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { notice, publish, quote } = require("./report.cjs");
const { scenarios, statusText } = require("./settings.cjs");
const device = require("./device.json");

function hasEvidence(folder, image) {
  const junit = join(folder, "result.xml");
  if (!existsSync(junit) || !statSync(junit).size) return false;
  const matches = globSync("**/" + image, { cwd: folder });
  return matches.length === 1 && statSync(join(folder, matches[0])).size > 0;
}

// Only a completed assertion may match an existing failure. A crash, timeout or
// broken device must block a merge even when it happens on both revisions.
function assertionKey(commands) {
  const index = commands.findIndex((item) => item.metadata?.status === "FAILED");
  const failed = commands[index];
  const condition = failed?.command?.assertConditionCommand;
  if (
    condition &&
    /AssertionFailed|Assertion is false/i.test(JSON.stringify(failed.metadata.error))
  ) {
    return JSON.stringify([index, condition]);
  }
}

function screenResult(id, size, folder, result) {
  const ok = result.status === 0 && hasEvidence(folder, scenarios[id].image);
  if (ok) return { id, size, status: "pass" };
  const commands = globSync("**/commands.json", { cwd: folder });
  let key;
  if (result.status === 1 && existsSync(join(folder, "result.xml")) && commands.length === 1) {
    key = assertionKey(JSON.parse(readFileSync(join(folder, commands[0]), "utf8")));
  }
  const lines = [result.stdout, result.stderr].join("\n").split(/\r?\n/);
  const detail =
    result.error?.message ||
    lines.find((line) => /Assertion|Error|Exception/i.test(line)) ||
    "검사 실패 또는 최종 화면 누락";
  for (const line of lines.slice(-20)) console.error("Maestro | " + line);
  return { id, size, status: key ? "failed" : "blocked", key, detail };
}

function reportScreen({ id, size, status, detail, key }, baseline) {
  const verdict =
    status === "failed" && baseline?.key && baseline.key === key ? "existing" : status;
  notice(id, verdict, size, detail);
  publish(
    "- " +
      scenarios[id].steps +
      " · 글자 크기 " +
      device.fontScale[size] +
      " · " +
      statusText[verdict] +
      (detail ? " " + quote(detail) : ""),
  );
  return verdict === "pass" || verdict === "existing";
}
module.exports = { assertionKey, hasEvidence, screenResult, reportScreen };
