import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { formatReport, parseArgs, run } from "../src/cli.ts";

function tempFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), "jmode-"));
  const file = join(dir, "run.jsonl");
  writeFileSync(file, content);
  return file;
}

test("parses flags in any order", () => {
  const parsed = parseArgs(["--json", "runs.jsonl", "--fix-newlines"]);
  assert.equal(parsed.kind, "ok");
  if (parsed.kind !== "ok") return;
  assert.equal(parsed.options.file, "runs.jsonl");
  assert.equal(parsed.options.json, true);
  assert.equal(parsed.options.fixNewlines, true);
});

test("rejects unknown flags and missing files", () => {
  assert.equal(parseArgs(["--nope", "runs.jsonl"]).kind, "error");
  assert.equal(parseArgs([]).kind, "error");
});

test("clean stream exits 0", () => {
  assert.equal(run([tempFile('{"id":1}\n{"id":2}\n')]), 0);
});

test("bad record exits 1", () => {
  assert.equal(run([tempFile('{"id":1}\n{"id":2,}\n')]), 1);
});

test("fix-newlines rewrites the file", () => {
  const file = tempFile('{"note":"a\nb"}\n');
  assert.equal(run([file, "--fix-newlines"]), 0);
  assert.match(readFileSync(file, "utf8"), /a\\nb/);
});

test("formats file line and column", () => {
  const report = { line: 3, byte: 12, column: 9, reason: 'unexpected character "}"' };
  assert.equal(formatReport(report, "runs.jsonl"), 'runs.jsonl:3:9: byte 12: unexpected character "}"');
});
