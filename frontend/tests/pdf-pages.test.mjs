import test from "node:test";
import assert from "node:assert/strict";
import { pageModel, selectPage, selectAllPages, selectedPageIndices } from "../src/lib/pdfPages.ts";

test("page models preserve source order and selection", () => {
  assert.deepEqual(pageModel(2, true, { width: 300, height: 400, rotation: 90 }, "iii"), {
    index: 2, number: 3, width: 300, height: 400, rotation: 90,
    label: "iii", thumbnailReference: 2, selected: true, originalOrder: 2
  });
});

test("selected source indices follow workspace order, including repeated pages", () => {
  const selection = { selected: new Set([2, 0, 1]), active: 0, anchor: 0 };
  assert.deepEqual(selectedPageIndices(selection, [4, 1, 4]), [4, 1, 4]);
  assert.deepEqual(selectedPageIndices(selection), [0, 1, 2]);
});

test("selection supports ranges, toggling and focus without mutation", () => {
  const initial = { selected: new Set(), active: 0, anchor: 0 };
  const first = selectPage(initial, 2, 6);
  const range = selectPage(first, 4, 6, { shift: true });
  assert.deepEqual([...range.selected], [2, 3, 4]);
  const toggled = selectPage(range, 3, 6, { toggle: true });
  assert.deepEqual([...toggled.selected], [2, 4]);
  assert.equal(selectPage(toggled, 5, 6, { focusOnly: true }).selected, toggled.selected);
  assert.equal(initial.selected.size, 0);
  assert.equal(selectPage(initial, 6, 6), initial);
  assert.deepEqual([...selectAllPages(3)], [0, 1, 2]);
});
