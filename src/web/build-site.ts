import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { renderHtmlBundle, type RenderBundleOptions } from "./bundle.js";
import { buildDemoPayload } from "./demo-personas.js";

export function writeStaticSite(
  outDir: string,
  options?: RenderBundleOptions
): { indexPath: string; nojekyllPath: string } {
  const resolvedDir = path.resolve(outDir);
  fs.mkdirSync(resolvedDir, { recursive: true });
  const indexPath = path.join(resolvedDir, "index.html");
  const nojekyllPath = path.join(resolvedDir, ".nojekyll");
  const html = renderHtmlBundle(buildDemoPayload(), options);
  fs.writeFileSync(indexPath, html, "utf8");
  fs.writeFileSync(nojekyllPath, "", "utf8");
  return { indexPath, nojekyllPath };
}

function resolveRealPath(target: string): string {
  try {
    return fs.realpathSync(target);
  } catch {
    return path.resolve(target);
  }
}

const currentFile = resolveRealPath(fileURLToPath(import.meta.url));
const invokedFile = process.argv[1] ? resolveRealPath(process.argv[1]) : "";
if (invokedFile && currentFile === invokedFile) {
  const outDir = process.argv[2] || "dist/site";
  writeStaticSite(outDir);
}
