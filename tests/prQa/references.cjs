const { posix } = require("node:path");

const code = /\.(?:tsx?|[mc]?jsx?)$/;
const relevant =
  /^(?:(?:src|assets|maestro|tests|supabase|scripts|patches|password-reset-web)\/.+\.(?:[mc]?[jt]sx?|json|ya?ml|sql|patch|png|svg|ttf|html|css)|(?:index\.ts|app\.config\.ts|app-brand\.json|password-recovery\.json|tsconfig\.json|babel\.config\.js|biome\.json|package\.json|pnpm-lock\.yaml|eas\.json))$/;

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
  if (file.startsWith("tests/") && !file.startsWith("tests/prQa")) {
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

module.exports = { references, relevant };
