const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { existsSync, readFileSync } = require("node:fs");
const { join, posix } = require("node:path");
const { paths, limits } = require("./settings.cjs");

const code = /\.(?:tsx?|[mc]?jsx?)$/;
const relevant =
  /^(?:(?:src|assets|maestro|tests|supabase|scripts|patches|password-reset-web)\/.+\.(?:[mc]?[jt]sx?|json|ya?ml|sql|patch|png|svg|ttf|html|css)|(?:index\.ts|app\.config\.ts|app-brand\.json|password-recovery\.json|tsconfig\.json|babel\.config\.js|biome\.json|package\.json|pnpm-lock\.yaml|eas\.json))$/;

function gitFiles(...args) {
  const output = execFileSync("git", [...args, "-z", "--"], {
    cwd: paths.project,
    windowsHide: true,
    timeout: limits.command,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
  return output.split("\0").filter((file) => relevant.test(file) && !file.includes("/.env"));
}

// These tests use a VM loader and read fixtures by path as well as importing modules.
function references(file, text) {
  if (!code.test(file)) return [];
  const ts = require("typescript");
  const folder = posix.dirname(file);
  const resolve = (value) => (value.startsWith(".") ? posix.join(folder, value) : value);
  const refs = new Set(
    ts
      .preProcessFile(text, true, true)
      .importedFiles.map((item) => item.fileName)
      .filter((name) => name.startsWith("."))
      .map(resolve),
  );
  if (file.startsWith("tests/") && !file.startsWith("tests/localQa")) {
    const scan = (node) => {
      if (ts.isTemplateExpression(node) && node.templateSpans.length === 1) {
        const { expression, literal } = node.templateSpans[0];
        const variants = ts.isConditionalExpression(expression)
          ? [expression.whenTrue.text, expression.whenFalse.text]
          : expression.getText() === "platform"
            ? ["ios", "android"]
            : [];
        for (const variant of variants) {
          const name = resolve(node.head.text + variant + literal.text);
          if (relevant.test(name)) refs.add(name);
        }
      }
      if (ts.isStringLiteralLike(node) && node.parent?.name !== node) {
        const name = resolve(node.text);
        if (relevant.test(name)) refs.add(name);
        if (/^\d{12,14}_\w+$/.test(name)) refs.add("supabase/migrations/" + name + ".sql");
      }
      ts.forEachChild(node, scan);
    };
    scan(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  }
  return [...refs];
}

function capture(previous = {}) {
  const files = {};
  for (const file of gitFiles("ls-files", "--cached", "--others", "--exclude-standard")) {
    const full = join(paths.project, file);
    if (!existsSync(full)) continue;
    const content = readFileSync(full);
    const hash = createHash("sha256").update(content).digest("hex");
    if (previous[file]?.hash === hash) {
      files[file] = previous[file];
      continue;
    }
    const text = code.test(file) ? new TextDecoder("utf-8", { fatal: true }).decode(content) : "";
    files[file] = { hash, refs: references(file, text) };
  }
  return files;
}

function differences(current, previous) {
  if (!previous) {
    return [
      ...new Set([
        ...gitFiles("diff", "--no-renames", "--name-only", "HEAD"),
        ...gitFiles("ls-files", "--others", "--exclude-standard"),
      ]),
    ].sort();
  }
  const names = new Set([...Object.keys(current), ...Object.keys(previous)]);
  return [...names].filter((file) => current[file]?.hash !== previous[file]?.hash).sort();
}

module.exports = { capture, differences, references };
