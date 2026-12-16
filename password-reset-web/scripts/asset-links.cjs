const { existsSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { applicationId } = require("../../password-recovery.json");

const fingerprintPattern = /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/;
const directory = path.resolve(__dirname, "../dist/.well-known");

function androidAppLinks(fingerprints) {
  const certificates = fingerprints.split(",").map((value) => value.trim().toUpperCase());
  if (!certificates.every((value) => fingerprintPattern.test(value))) {
    throw new Error(
      "ANDROID_APP_LINKS_SHA256 must contain comma-separated SHA-256 certificate fingerprints.",
    );
  }
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: applicationId,
        sha256_cert_fingerprints: certificates,
      },
    },
  ];
}

if (require.main === module) {
  if (!existsSync(path.join(directory, "apple-app-site-association"))) {
    throw new Error("Missing iOS association file in web export.");
  }
  const fingerprints = process.env.ANDROID_APP_LINKS_SHA256;
  if (fingerprints) {
    const links = androidAppLinks(fingerprints);
    writeFileSync(path.join(directory, "assetlinks.json"), JSON.stringify(links, null, 2));
  } else {
    console.warn(
      "ANDROID_APP_LINKS_SHA256 is unset. Android recovery links will open the web page.",
    );
  }
}

module.exports = { androidAppLinks };
