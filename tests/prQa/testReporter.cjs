const { relative } = require("node:path");

// Read Node's test events directly so assertion text never controls the verdict.
module.exports = async function* report(events) {
  const issues = [];
  let total = 0;
  let skipped = 0;
  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") continue;
    if (data.skip || data.todo) {
      skipped++;
      continue;
    }
    total++;
    if (type === "test:pass") continue;
    const error = data.details?.error;
    if (error?.failureType === "subtestsFailed") continue;
    if (error?.failureType !== "testCodeFailure") throw error ?? new Error("테스트 실행 실패");
    const cause = error.cause ?? error;
    if (cause.code !== "ERR_ASSERTION") throw cause;
    issues.push({
      file: relative(process.cwd(), data.file).replaceAll("\\", "/"),
      line: data.line,
      code: data.name,
      message: cause.message,
    });
  }
  yield JSON.stringify({ total, skipped, issues });
};
