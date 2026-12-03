import assert from "node:assert/strict";
import test from "node:test";

import { PAYLOAD_SCHEMA_VERSION, type RewindPayload } from "../../src/contracts/payload.js";

test("payload contract exposes schema version 1", () => {
  assert.equal(PAYLOAD_SCHEMA_VERSION, 1);
  const sample: Pick<RewindPayload, "schema_version" | "mode" | "default_persona"> = {
    schema_version: PAYLOAD_SCHEMA_VERSION,
    mode: "demo",
    default_persona: "demo"
  };
  assert.equal(sample.mode, "demo");
});
