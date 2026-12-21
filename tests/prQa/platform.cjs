const ts = require("typescript");
const { dirname, join, resolve, relative, sep } = require("node:path");
const { readFileSync } = require("node:fs");

// Apply platform priority to local runtime imports only. Type-only imports use
// the project's shared contracts, including same-name .ios.tsx / .tsx pairs.
function platformCheck(platform, files, root = process.cwd()) {
  const other = { ios: "android", android: "ios" }[platform];
  if (!other) throw new Error("Unknown target platform");
  const config = ts.getParsedCommandLineOfConfigFile(
    join(root, "tsconfig.json"),
    { noEmit: true },
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(diagnostic) {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
      },
    },
  );
  const { options, fileNames, errors } = config;
  const host = ts.createCompilerHost(options);
  const platformOptions = {
    ...options,
    moduleSuffixes: ["." + platform, ...(options.moduleSuffixes ?? [""])],
  };
  const appRoot = join(root, "src") + sep;
  const resolver = (opts) => {
    const cache = ts.createModuleResolutionCache(root, host.getCanonicalFileName, opts);
    return (name, file, reference) =>
      ts.resolveModuleName(name, file, opts, host, cache, reference);
  };
  const standard = resolver(options);
  const native = resolver(platformOptions);
  host.resolveModuleNameLiterals = (imports, file, reference) =>
    imports.map((literal) => {
      const local =
        literal.text.startsWith(".") && resolve(dirname(file), literal.text).startsWith(appRoot);
      const typesOnly = literal.parent?.importClause?.isTypeOnly || literal.parent?.isTypeOnly;
      return (local && !typesOnly ? native : standard)(literal.text, file, reference);
    });
  const rootNames = files
    ? [
        ...files.map((file) => join(root, file)),
        ...fileNames.filter((file) => file.endsWith(".d.ts")),
      ]
    : fileNames.filter((file) => !file.includes("." + other + "."));
  const program = ts.createProgram({
    rootNames,
    options,
    host,
    configFileParsingDiagnostics: errors,
  });
  const diagnostics = files
    ? [
        ...errors,
        ...program.getOptionsDiagnostics(),
        ...files.flatMap((file) => {
          const code = program.getSourceFile(join(root, file));
          if (!code) throw new Error("검사 대상 파일을 찾지 못했습니다. " + file);
          return [
            ...program.getSyntacticDiagnostics(code),
            ...program.getSemanticDiagnostics(code),
          ];
        }),
      ]
    : ts.getPreEmitDiagnostics(program);
  if (diagnostics.some((item) => !item.file || item.start === undefined)) {
    throw new Error(ts.formatDiagnostics(diagnostics, host));
  }
  const errorsByFile = diagnostics.map((item) => ({
    file: relative(root, item.file.fileName).replaceAll("\\", "/"),
    line: item.file.getLineAndCharacterOfPosition(item.start).line + 1,
    code: "TS" + item.code,
    message: ts
      .flattenDiagnosticMessageText(item.messageText, " ")
      .replace(/"[^"]+"(?: \| "[^"]+")+/g, (union) => union.split(" | ").sort().join(" | ")),
  }));
  return { total: files.length, issues: errorsByFile };
}

if (require.main === module) {
  const [, , platform, selection] = process.argv;
  const files = JSON.parse(readFileSync(selection, "utf8")).types[platform];
  process.stdout.write(JSON.stringify(platformCheck(platform, files)));
}
