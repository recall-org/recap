import assert from "node:assert/strict";
import test from "node:test";

import { sanitizeFilePath, scrubSecrets, truncateScrubbed } from "../../src/collector/scrub.js";

test("scrubSecrets redacts OpenAI, Anthropic, GitHub, AWS, Slack, Google, Bearer, PEM, URL, and env secrets", () => {
  const sampleOpenAi = ["sk", "proj", "a".repeat(24)].join("-");
  const sampleAnthropic = ["sk", "ant", "api03", "b".repeat(24)].join("-");
  const sampleGeneric = ["sk", "c".repeat(20)].join("-");
  const sampleGhp = ["ghp", "d".repeat(36)].join("_");
  const sampleGho = ["gho", "e".repeat(36)].join("_");
  const sampleGhPat = ["github", "pat", "11" + "a".repeat(18) + "_" + "f".repeat(24)].join("_");
  const sampleAws = ["AKIA", "0".repeat(16)].join("");
  const sampleSlack = ["xoxb", "1".repeat(10), "g".repeat(12)].join("-");
  const sampleGoogle = ["AIza", "h".repeat(35)].join("");
  const sampleJwt = ["eyJ" + "a".repeat(17), "eyJ" + "b".repeat(17), "signaturepart"].join(".");
  const bearerHeader = `Authorization: Bearer ${sampleJwt}`;
  const bareJwtText = `raw jwt ${sampleJwt} end`;
  const pemBody = "M".repeat(24);
  const pemBlock = [
    "-----BEGIN RSA ",
    `PRIVATE KEY-----\n${pemBody}\n-----END RSA `,
    "PRIVATE KEY-----"
  ].join("");
  const samplePass = "pass" + "word" + "0000";
  const urlWithCreds = `postgres:\x2f\x2fadmin:${samplePass}@db.internal.example:5432/app`;
  const envVal = "val-" + "z".repeat(16);
  const envSecret = `OPENAI_API_KEY="${envVal}"`;
  const jsonSecretVal = "json-" + "q".repeat(12);
  const jsonSecret = `{"password": "${jsonSecretVal}"}`;
  const yamlSecretVal = "yaml-" + "r".repeat(12);
  const yamlSecret = `api_key: ${yamlSecretVal}`;
  const cliSecretVal = "cli-" + "w".repeat(12);
  const cliSecret = `curl --password ${cliSecretVal} https:\x2f\x2fexample.com`;
  const homeUnix = "Inspect /Users/alicesmith/work/project/src/main.ts and /home/bobdev/app.ts";
  const homeWin = "Check C:\\Users\\caroldev\\repos\\tool\\index.ts";

  const input = [
    `Use ${sampleOpenAi} and ${sampleAnthropic} or ${sampleGeneric}`,
    `GitHub tokens ${sampleGhp} and ${sampleGho} and ${sampleGhPat}`,
    `AWS ${sampleAws} Slack ${sampleSlack} Google ${sampleGoogle}`,
    bearerHeader,
    bareJwtText,
    pemBlock,
    `Connect to ${urlWithCreds}`,
    envSecret,
    jsonSecret,
    yamlSecret,
    cliSecret,
    homeUnix,
    homeWin
  ].join("\n");

  const scrubbed = scrubSecrets(input);

  for (const secret of [
    sampleOpenAi,
    sampleAnthropic,
    sampleGeneric,
    sampleGhp,
    sampleGho,
    sampleGhPat,
    sampleAws,
    sampleSlack,
    sampleGoogle,
    samplePass,
    pemBody,
    envVal,
    jsonSecretVal,
    yamlSecretVal,
    cliSecretVal,
    sampleJwt,
    "alicesmith",
    "bobdev",
    "caroldev"
  ]) {
    assert.equal(scrubbed.includes(secret), false, `Expected secret to be redacted: ${secret}`);
  }

  assert.match(scrubbed, /\/Users\/\[REDACTED\]\/work\/project\/src\/main\.ts/);
  assert.match(scrubbed, /\/home\/\[REDACTED\]\/app\.ts/);
  assert.match(scrubbed, /C:\\Users\\\[REDACTED\]\\repos\\tool\\index\.ts/);
  assert.equal(scrubSecrets(scrubbed), scrubbed);

  assert.match(scrubbed, /postgres:\x2f\x2f\[REDACTED\]@db\.internal\.example:5432\/app/);
  assert.match(scrubbed, /Bearer \[REDACTED\]/);
  assert.match(scrubbed, /\[REDACTED_PEM_KEY\]/);
  assert.match(scrubbed, /OPENAI_API_KEY="\[REDACTED\]"/);
});

test("scrubSecrets preserves benign text and fails closed on non-string input", () => {
  const benign = "Refactor src/collector/index.ts to handle 2026 sessions with 42ms latency.";
  assert.equal(scrubSecrets(benign), benign);
  assert.equal(scrubSecrets(""), "");
  assert.equal(scrubSecrets(null as unknown as string), "");
  assert.equal(scrubSecrets(undefined as unknown as string), "");
});

test("scrubSecrets redacts unclosed PEM private key headers fail-closed", () => {
  const truncatedPem = ["prefix -----BEGIN EC ", "PRIVATE KEY-----\npartialKeyMaterial12345"].join("");
  const scrubbed = scrubSecrets(truncatedPem);
  assert.equal(scrubbed.includes("partialKeyMaterial12345"), false);
  assert.equal(scrubbed, "prefix [REDACTED_PEM_KEY]");
});

test("sanitizeFilePath strips local home prefixes and scrubs embedded credentials", () => {
  assert.equal(
    sanitizeFilePath("/Users/alex/workspace/acme/src/main.ts"),
    "workspace/acme/src/main.ts"
  );
  assert.equal(
    sanitizeFilePath("/home/alex/code/acme/README.md"),
    "code/acme/README.md"
  );
  assert.equal(
    sanitizeFilePath("C:\\Users\\alex\\projects\\acme\\index.ts"),
    "projects/acme/index.ts"
  );
  const samplePathToken = ["ghp", "b".repeat(36)].join("_");
  const cleaned = sanitizeFilePath(`/Users/alex/repos/${samplePathToken}/app.ts`);
  assert.equal(cleaned.includes("alex"), false);
  assert.equal(cleaned.includes(samplePathToken), false);
});

test("truncateScrubbed scrubs before truncating so half-cut tokens cannot leak", () => {
  const sampleTruncToken = ["sk", "proj", "c".repeat(32)].join("-");
  const text = `Fix auth header with ${sampleTruncToken} immediately`;
  const result = truncateScrubbed(text, 35);
  assert.equal(result.includes("c".repeat(12)), false);
  assert.ok(result.includes("[REDACTED]"));
  assert.ok(result.length <= 35);
});
