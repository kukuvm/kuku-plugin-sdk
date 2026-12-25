#!/usr/bin/env node
/**
 * Zero-dependency build script for `@kuku-remote/plugin-sdk` (Apache-2.0).
 *
 * Uses `tsc` when installed on PATH (or local node_modules) for full typechecking + `.d.ts`
 * emission, and falls back to Node 22+ native type stripping (`module.stripTypeScriptTypes`)
 * when running in an offline zero-dep environment without TypeScript installed.
 *
 * Outputs:
 *   dist/index.js                    (ESM entry)
 *   dist/index.d.ts                  (TypeScript declarations)
 *   dist/kuku-plugin-sdk.browser.mjs (single-file browser ESM bundle)
 *   dist/kuku-plugin-sdk.umd.js      (classic `<script>` bundle attaching `globalThis.KukuPluginSdk`)
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import modulePkg from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SRC_DIR = path.join(ROOT, "ts-sdk", "src");
const DIST_DIR = path.join(ROOT, "dist");

const SOURCE_ORDER = ["dom.ts", "binary.ts", "rpc.ts", "index.ts"];

function findTsc() {
  const candidates = [
    path.join(ROOT, "node_modules", ".bin", "tsc"),
    path.join(ROOT, "..", "kuku-remote", "node_modules", ".bin", "tsc"),
    "tsc",
  ];
  for (const bin of candidates) {
    try {
      execFileSync(bin, ["--version"], { stdio: "ignore" });
      return bin;
    } catch {
      // Try next candidate.
    }
  }
  return null;
}

function stripTsSource(code, filename) {
  if (typeof modulePkg.stripTypeScriptTypes === "function") {
    return modulePkg.stripTypeScriptTypes(code, { mode: "strip", sourceUrl: filename });
  }
  throw new Error(
    "Neither `tsc` nor Node `module.stripTypeScriptTypes` (Node 22+) is available to build SDK."
  );
}

function stripImportsAndExportsForBundle(jsCode) {
  const lines = jsCode.split(/\r?\n/);
  const out = [];
  let skipBlock = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (skipBlock) {
      if (trimmed.includes("}") && /\bfrom\s+["']/.test(trimmed)) {
        skipBlock = false;
      }
      continue;
    }
    if (/^import\s+/.test(trimmed)) {
      if (trimmed.includes("{") && !/\bfrom\s+["']/.test(trimmed)) {
        skipBlock = true;
      }
      continue;
    }
    if (/^export\s+\{[\s\S]*\}\s+from\s+["']/.test(trimmed)) {
      continue;
    }
    if (/^export\s+\{/.test(trimmed) && !trimmed.includes("}")) {
      skipBlock = true;
      continue;
    }
    if (/^export\s+type\s+/.test(trimmed)) {
      continue;
    }
    out.push(line.replace(/^export\s+(?=(const|let|var|function|async function|class)\b)/, ""));
  }
  return out.join("\n");
}

function extractExportedRuntimeNames(sources) {
  const names = new Set();
  const re = /^export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm;
  for (const src of sources) {
    let m;
    while ((m = re.exec(src)) !== null) {
      names.add(m[1]);
    }
  }
  return [...names].sort();
}

function generateDtsBarrelFallback() {
  const header = `// Generated fallback declaration barrel (install TypeScript and re-run \`npm run build\` for full emitted .d.ts)\n`;
  return (
    header +
    [
      `export * from "../ts-sdk/src/index.ts";`,
    ].join("\n") +
    "\n"
  );
}

function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const tscBin = findTsc();
  if (tscBin) {
    console.log(`[build-sdk] Using tsc (emitDeclarationOnly): ${tscBin}`);
    execFileSync(tscBin, ["-p", path.join(ROOT, "tsconfig.json"), "--emitDeclarationOnly"], {
      stdio: "inherit",
      cwd: ROOT,
    });
    for (const file of fs.readdirSync(DIST_DIR)) {
      if (!file.endsWith(".d.ts")) continue;
      const fp = path.join(DIST_DIR, file);
      const raw = fs.readFileSync(fp, "utf8");
      const fixed = raw.replace(/(from\s+["']\.\/[a-zA-Z0-9_-]+)\.ts(["'])/g, "$1.js$2");
      if (fixed !== raw) fs.writeFileSync(fp, fixed, "utf8");
    }
  } else {
    console.log("[build-sdk] tsc not found — writing .d.ts barrel fallback");
    fs.writeFileSync(path.join(DIST_DIR, "index.d.ts"), generateDtsBarrelFallback(), "utf8");
  }

  for (const file of SOURCE_ORDER) {
    const srcPath = path.join(SRC_DIR, file);
    const raw = fs.readFileSync(srcPath, "utf8");
    const stripped = stripTsSource(raw, file).replace(
      /(from\s+["']\.\/[a-zA-Z0-9_-]+)\.ts(["'])/g,
      "$1.js$2"
    );
    fs.writeFileSync(path.join(DIST_DIR, file.replace(/\.ts$/, ".js")), stripped, "utf8");
  }

  // Build single-file browser ESM + UMD bundles directly from stripped sources.
  const rawSources = SOURCE_ORDER.map((f) => fs.readFileSync(path.join(SRC_DIR, f), "utf8"));
  const exportNames = extractExportedRuntimeNames(rawSources);
  const bundledBody = SOURCE_ORDER.map((f, idx) => {
    const js = stripTsSource(rawSources[idx], f);
    return `// --- ${f} ---\n${stripImportsAndExportsForBundle(js)}`;
  }).join("\n\n");

  const banner = `/* @kuku-remote/plugin-sdk ABI v1.6.0 (Apache-2.0) — Generated single-file bundle */\n`;
  const browserMjs = `${banner}${bundledBody}\n\nexport {\n  ${exportNames.join(",\n  ")}\n};\n`;
  const umdJs = `${banner}(function (global) {\n"use strict";\n${bundledBody}\nconst api = {\n  ${exportNames.join(",\n  ")}\n};\nglobal.KukuPluginSdk = api;\nif (typeof module === "object" && module && module.exports) module.exports = api;\n})(typeof globalThis !== "undefined" ? globalThis : this);\n`;

  fs.writeFileSync(path.join(DIST_DIR, "kuku-plugin-sdk.browser.mjs"), browserMjs, "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "kuku-plugin-sdk.umd.js"), umdJs, "utf8");

  const summary = fs
    .readdirSync(DIST_DIR)
    .sort()
    .map((f) => `  - dist/${f} (${fs.statSync(path.join(DIST_DIR, f)).size} B)`)
    .join("\n");
  console.log(`[build-sdk] Built @kuku-remote/plugin-sdk successfully:\n${summary}`);
}

main();
