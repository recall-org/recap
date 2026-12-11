import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, "dist/extension");
const binary = path.join(output, process.platform === "win32" ? "recall-recap.exe" : "recall-recap");

fs.mkdirSync(output, { recursive: true });
await build({
  entryPoints: [path.join(root, "src/cli.ts")],
  outfile: path.join(output, "recap.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node26",
  legalComments: "none"
});

const config = path.join(output, "sea.json");
fs.writeFileSync(config, JSON.stringify({
  main: path.join(output, "recap.mjs"),
  mainFormat: "module",
  output: binary,
  disableExperimentalSEAWarning: true,
  useSnapshot: false,
  useCodeCache: false,
  assets: { "package.json": path.join(root, "package.json") }
}));
execFileSync(process.execPath, ["--build-sea", config], { stdio: "inherit" });
if (process.platform === "darwin") {
  execFileSync("codesign", ["--sign", "-", binary], { stdio: "inherit" });
}
const nodeDirectory = path.dirname(process.execPath);
const license = [path.join(nodeDirectory, "LICENSE"), path.join(nodeDirectory, "../LICENSE")]
  .find((candidate) => fs.existsSync(candidate));
if (!license) {
  throw new Error("The official Node.js distribution LICENSE is required to package the extension.");
}
fs.copyFileSync(license, path.join(output, "NODE-LICENSE"));
process.stdout.write(`${binary}\n`);
