const { appendFileSync } = require("node:fs");
const { changes } = require("./changes.cjs");
const { runChecks } = require("./checks.cjs");
const { blocking, summary, publish, notice } = require("./report.cjs");

const [, , base, head] = process.argv;
const scope = changes(base, head);
const checks = runChecks(scope);
publish(summary(scope, checks));
for (const result of checks) {
  const issue = result.added?.[0] ?? result.existing?.[0];
  notice(result.id, result.status, issue?.file, issue?.code);
}
if (scope.missing.length) notice("coverage", "gap", scope.missing[0]);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, "screens=" + scope.screens.join(",") + "\n");
}
if (checks.some(blocking)) process.exitCode = 1;
