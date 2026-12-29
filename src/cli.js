#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const { audit } = require("./index");
const { renderTerminal, renderMarkdown, renderJson } = require("./render");
const pkg = require("../package.json");

function usage() {
  return [
    "Usage: itch-page-ready [folder] [options]",
    "",
    "Audit a folder of itch.io page assets and score its readiness.",
    "",
    "Options:",
    "  --format <terminal|markdown|json>  Output format (default: terminal)",
    "  --output <file>                    Write the report to a file",
    "  --fail-under <0-100>               Exit 1 if the score is below this",
    "  --strict                           Exit 1 if any required check fails",
    "  --help                             Show this help",
    "  --version                          Show version",
  ].join("\n");
}

function main(argv) {
  let folder = ".";
  let format = "terminal";
  let output = null;
  let failUnder = null;
  let strict = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") { console.log(usage()); return 0; }
    if (arg === "--version" || arg === "-v") { console.log(pkg.version); return 0; }
    if (arg === "--strict") { strict = true; continue; }
    if (arg === "--format") { format = argv[++i]; continue; }
    if (arg === "--output") { output = argv[++i]; continue; }
    if (arg === "--fail-under") { failUnder = Number(argv[++i]); continue; }
    if (arg.startsWith("-")) { console.error(`Unknown option: ${arg}\n\n${usage()}`); return 2; }
    folder = arg;
  }
  if (!["terminal", "markdown", "json"].includes(format)) {
    console.error(`Invalid --format: ${format}`);
    return 2;
  }
  if (failUnder !== null && (!Number.isFinite(failUnder) || failUnder < 0 || failUnder > 100)) {
    console.error("--fail-under must be a number between 0 and 100");
    return 2;
  }
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) {
    console.error(`Not a directory: ${folder}`);
    return 2;
  }

  const report = audit(folder);
  const text = format === "json" ? renderJson(report)
    : format === "markdown" ? renderMarkdown(report)
    : renderTerminal(report);
  if (output) fs.writeFileSync(output, text + "\n");
  else console.log(text);

  if (strict && report.requiredFailures > 0) return 1;
  if (failUnder !== null && report.score < failUnder) return 1;
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));

module.exports = { main };
