import test from "node:test";
import assert from "node:assert/strict";

import { checkLine, checkStream, fixRawNewlines, scanText } from "../src/scan.ts";

test("accepts a nested record", () => {
  const line = '{"id":"a","scores":[1,2.5,-3e2],"ok":true,"note":null}';
  assert.equal(scanText(line), null);
});

test("flags a trailing comma", () => {
  const report = checkLine('{"a":1,}', 4);
  assert.ok(report);
  assert.equal(report.line, 4);
  assert.equal(report.column, 8);
  assert.match(report.reason, /unexpected character/);
});

test("reports bytes separately from columns", () => {
  const report = checkLine('{"t":"\u00e9\u00e9",}', 1);
  assert.ok(report);
  assert.equal(report.column, 11);
  assert.equal(report.byte, 12);
});

test("stops at the first bad line", () => {
  const report = checkStream('{"id":1}\n{"id":2,}\n{"id":3}\n');
  assert.ok(report);
  assert.equal(report.line, 2);
});

test("skips blank lines and crlf endings", () => {
  assert.equal(checkStream('{"id":1}\r\n\r\n{"id":2}\r\n'), null);
});

test("escapes raw newlines inside strings", () => {
  const fixed = fixRawNewlines('{"note":"one\ntwo"}');
  assert.equal(fixed.fixes, 1);
  assert.equal(scanText(fixed.text), null);
  assert.equal(fixRawNewlines(fixed.text).fixes, 0);
});
