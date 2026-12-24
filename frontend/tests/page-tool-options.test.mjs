import test from "node:test";
import assert from "node:assert/strict";
import { splitRangeGroups } from "../src/lib/pageToolOptions.ts";

test("split ranges use one-based pages and preserve group order", () => {
  assert.deepEqual(splitRangeGroups("1-3,3;5,4", 5), [[0, 1, 2], [4, 3]]);
});

test("invalid split ranges are rejected", () => {
  for (const text of ["", "0", "4-2", "1-6", "1;", "a", "1,,2"])
    assert.throws(() => splitRangeGroups(text, 5));
});
