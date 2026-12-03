#!/usr/bin/env node

import { PAYLOAD_SCHEMA_VERSION } from "./contracts/payload.js";

const args = process.argv.slice(2);
if (args.includes("--version") || args.includes("-v")) {
  process.stdout.write("0.1.0-alpha.1\n");
  process.exit(0);
}

process.stdout.write(
  `recall-recap (schema v${PAYLOAD_SCHEMA_VERSION})\nRun npx @recall-org/recap to generate your local Recall year-in-review.\n`
);
