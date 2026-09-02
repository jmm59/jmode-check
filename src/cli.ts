#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import type { LineReport } from "./scan.ts";
import { checkStream, fixRawNewlines } from "./scan.ts";

const USAGE = "usage: jmode <file.jsonl> [--fix-newlines] [--json]";

export interface Options {
  file: string;
  fixNewlines: boolean;
  json: boolean;
}

export type Parsed = { kind: "ok"; options: Options } | { kind: "error"; message: string };

export function parseArgs(argv: string[]): Parsed {
  const options: Options = { file: "", fixNewlines: false, json: false };
  for (const arg of argv) {
    if (arg === "--fix-newlines") {
      options.fixNewlines = true;
      continue;
    }
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") return { kind: "error", message: USAGE };
    if (arg.startsWith("-")) return { kind: "error", message: `unknown flag ${arg}\n${USAGE}` };
    if (options.file !== "") return { kind: "error", message: `unexpected argument ${arg}` };
    options.file = arg;
  }
  if (options.file === "") return { kind: "error", message: USAGE };
  return { kind: "ok", options };
}

export function formatReport(report: LineReport, file: string): string {
  return `${file}:${report.line}:${report.column}: byte ${report.byte}: ${report.reason}`;
}

export function run(argv: string[]): number {
  const parsed = parseArgs(argv);
  if (parsed.kind === "error") {
    process.stderr.write(`${parsed.message}\n`);
    return 2;
  }
  const { file, fixNewlines, json } = parsed.options;
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (err) {
    process.stderr.write(`cannot read ${file}: ${(err as Error).message}\n`);
    return 2;
  }
  if (fixNewlines) {
    const fixed = fixRawNewlines(text);
    if (fixed.fixes > 0) {
      writeFileSync(file, fixed.text);
      text = fixed.text;
      if (!json) process.stdout.write(`escaped ${fixed.fixes} raw control characters\n`);
    }
  }
  const report = checkStream(text);
  if (report === null) {
    if (json) process.stdout.write(`${JSON.stringify({ ok: true, file })}\n`);
    else process.stdout.write(`${file}: ok\n`);
    return 0;
  }
  if (json) process.stdout.write(`${JSON.stringify({ ok: false, file, ...report })}\n`);
  else process.stderr.write(`${formatReport(report, file)}\n`);
  return 1;
}

const invoked = process.argv[1] === undefined ? "" : pathToFileURL(process.argv[1]).href;
if (import.meta.url === invoked) {
  process.exitCode = run(process.argv.slice(2));
}
