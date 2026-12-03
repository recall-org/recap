import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { PAYLOAD_SCHEMA_VERSION, type RewindPayload } from "../../src/contracts/payload.js";
import { buildDemoPayload, DEMO_PERSONAS, writeStaticSite } from "../../src/web/index.js";

test("writeStaticSite writes index.html and .nojekyll into output directory", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-site-test-"));
  try {
    const { indexPath, nojekyllPath } = writeStaticSite(tmpDir);
    assert.equal(indexPath, path.join(tmpDir, "index.html"));
    assert.equal(nojekyllPath, path.join(tmpDir, ".nojekyll"));
    assert.ok(fs.existsSync(indexPath));
    assert.ok(fs.existsSync(nojekyllPath));

    const html = fs.readFileSync(indexPath, "utf8");
    const nojekyll = fs.readFileSync(nojekyllPath, "utf8");
    assert.equal(nojekyll, "");
    assert.ok(html.length > 10000, "index.html must be larger than 10KB");
    assert.ok(html.startsWith("<!DOCTYPE html>"));

    const match = html.match(/<script id="rewind-payload" type="application\/json">([\s\S]*?)<\/script>/);
    assert.ok(match);
    const payload = JSON.parse(match[1]) as RewindPayload;
    assert.equal(payload.schema_version, PAYLOAD_SCHEMA_VERSION);
    assert.equal(payload.mode, "demo");
    assert.equal(payload.default_persona, "demo");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("synthetic demo personas contain zero local paths or real UUIDs", () => {
  const serialized = JSON.stringify(buildDemoPayload());
  const bannedPatterns = [
    /\/Users\//,
    /\/home\//,
    /[A-Za-z]:\\\\Users\\\\/,
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i
  ];
  for (const pattern of bannedPatterns) {
    assert.equal(pattern.test(serialized), false, `demo payload must not match ${pattern}`);
  }

  assert.deepEqual(Object.keys(DEMO_PERSONAS).sort(), ["cold", "demo", "single"]);
  assert.equal(DEMO_PERSONAS.demo.agents_count, 8);
  assert.equal(DEMO_PERSONAS.demo.longest_night.beats.length, 6);
  assert.ok(DEMO_PERSONAS.cold.coverage_warning);
  assert.equal(DEMO_PERSONAS.single.agents_count, 1);
});
