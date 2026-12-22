const { execFileSync, spawnSync } = require("node:child_process");
const {
  copyFileSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  statSync,
} = require("node:fs");
const { basename, dirname, join } = require("node:path");
const { paths, limits } = require("./settings.cjs");
const { inputs, fingerprint } = require("./source.cjs");
const { configureCopy, configureGradle, isolatedEnvironment } = require("./buildConfig.cjs");
const { publishLocalPackage } = require("./package.cjs");

const gradleArgs = [
  "-classpath",
  "gradle/wrapper/gradle-wrapper.jar",
  "org.gradle.wrapper.GradleWrapperMain",
  ":app:assembleRelease",
  "--offline",
  "--no-daemon",
  "--max-workers=3",
  "--console=plain",
  "-PreactNativeArchitectures=x86_64",
  "-Pandroid.enableMinifyInReleaseBuilds=false",
  "-Pandroid.enableShrinkResourcesInReleaseBuilds=false",
  "-Pandroid.enablePngCrunchInReleaseBuilds=false",
  "-Dorg.gradle.jvmargs=-Xmx3584m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8",
];

function copyInputs(app) {
  for (const name of globSync(inputs, { cwd: paths.project })) {
    const src = join(paths.project, name);
    const dest = join(app, name);
    if (!statSync(src).isFile()) continue;
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
  }
  const result = spawnSync(
    "robocopy.exe",
    [
      join(paths.project, "node_modules"),
      join(app, "node_modules"),
      "/E",
      "/XJ",
      "/MT:4",
      "/R:1",
      "/W:1",
      "/NDL",
      "/NFL",
      "/NJH",
      "/NJS",
      "/NP",
      "/XD",
      ".cache",
      ".cxx",
      ".gradle",
      "/XF",
      ".env",
      ".env.*",
      "*.keystore",
      "*.jks",
      "*.p8",
      "*.p12",
    ],
    { windowsHide: true, timeout: limits.checks, stdio: "inherit" },
  );
  // Robocopy exit codes below 8 represent successful copies or differences.
  if (result.error || result.status === null || result.status >= 8)
    throw new Error("의존성 복사 실패");
}

function build() {
  // CMake repeats this Windows path in object names. Keep the prefix short.
  const work = paths.home;
  const prefix = "b-";
  mkdirSync(work, { recursive: true });
  const app = mkdtempSync(join(work, prefix));
  const options = {
    cwd: app,
    env: isolatedEnvironment(),
    timeout: limits.build,
    windowsHide: true,
    stdio: "inherit",
  };
  try {
    const source = fingerprint();
    copyInputs(app);
    if (source !== fingerprint(app)) throw new Error("복사한 소스가 일치하지 않습니다.");
    configureCopy(app);
    execFileSync(
      process.execPath,
      [
        "node_modules/expo/bin/cli",
        "prebuild",
        "--platform",
        "android",
        "--no-install",
        "--template",
        "./node_modules/expo/template.tgz",
      ],
      options,
    );
    configureGradle(app);
    execFileSync(paths.java, gradleArgs, { ...options, cwd: join(app, "android") });
    console.log(publishLocalPackage(app, source));
  } finally {
    if (dirname(realpathSync(app)) === realpathSync(work) && basename(app).startsWith(prefix)) {
      rmSync(app, { recursive: true, maxRetries: 3 });
    }
  }
}

if (require.main === module) build();
