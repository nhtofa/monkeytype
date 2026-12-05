import { createHash } from "node:crypto";

// Fingerprints of credentials published in old examples. Keep plaintext
// values out of runtime errors, logs, and new commits.
const publishedCredentials = new Set([
  "2761fe5359994fbdf195968da606363bfbfdf51a60aa150223b95de3299b43ea",
  "9566d245c506d9df629aaaa146e189e50ff50179118bb21b51e034b8a44c06e0",
  "e1726c91727ce607d09480d38501c721d5e2cefc231a1c0ce96f557e5b9e6aec",
  "f5e95c9954635b65acab57e6d5ea663eb900f06dc8794a90358f5abb1c77d4e0",
  "5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8",
]);

export function checkDeploymentCredentials(env: NodeJS.ProcessEnv): void {
  if (env["MODE"] === "dev") return;
  for (const name of [
    "EMAIL_PASS",
    "RECAPTCHA_SECRET",
    "MAIL_PASSWORD",
    "ACCESS_TOKEN_SECRET",
    "REFRESH_TOKEN_SECRET",
  ]) {
    const value = env[name];
    if (
      value !== undefined &&
      value !== "" &&
      publishedCredentials.has(createHash("sha256").update(value).digest("hex"))
    ) {
      throw new Error(
        `${name} uses a published example credential. Replace or remove it before starting.`,
      );
    }
  }
}
