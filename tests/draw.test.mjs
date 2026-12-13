import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeName, shuffle } from "../lib/draw.ts";

test("one recipient per person without self matches, including the last person", () => {
  for (let n = 2; n <= 32; n++)
    for (let trial = 0; trial < 100; trial++) {
      const order = shuffle(n);
      assert.equal(new Set(order).size, n);
      order.forEach((r, i) => {
        assert.ok(r >= 0 && r < n);
        assert.notEqual(r, i);
      });
    }
});
test("invalid group sizes and equivalent spellings", () => {
  assert.throws(() => shuffle(1));
  assert.throws(() => shuffle(0));
  assert.equal(normalizeName("  MＡYa   A. "), "maya a.");
});
