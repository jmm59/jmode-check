import test from "node:test";
import assert from "node:assert/strict";

import { fixRawNewlines, scanText } from "../src/scan.ts";

test("escapes each raw control character once", () => {
  const input = '{"note":"one\ntwo","tab":"a\tb"}';
  const first = fixRawNewlines(input);
  assert.equal(first.fixes, 2);
  assert.equal(scanText(first.text), null);
  const second = fixRawNewlines(first.text);
  assert.equal(second.fixes, 0);
  assert.equal(second.text, first.text);
});

test("leaves escaped sequences alone", () => {
  const input = '{"note":"one\\ntwo"}';
  const result = fixRawNewlines(input);
  assert.equal(result.fixes, 0);
  assert.equal(result.text, input);
});
