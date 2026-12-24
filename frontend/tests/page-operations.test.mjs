import test from "node:test";
import assert from "node:assert/strict";
import { applyPageAction, createDraft, emptyHistory, movePageOrder, parityPositions, recordAction } from "../src/lib/pageOperations.ts";

const sources = pages => pages.map(page => page.sourceIndex);

test("draft actions compose without modifying the source plan", () => {
  const initial = createDraft(4);
  const rotated = applyPageAction(initial, { type: "rotate", positions: [1], degrees: -90 });
  assert.equal(rotated[1].rotation, 270);
  assert.equal(rotated[0], initial[0]);
  const copies = applyPageAction(rotated, { type: "duplicate", positions: [1] });
  assert.deepEqual(sources(copies), [0, 1, 1, 2, 3]);
  assert.notEqual(copies[1].id, copies[2].id);
  assert.deepEqual(sources(applyPageAction(copies, { type: "delete", positions: [0, 3] })), [1, 1, 3]);
  assert.deepEqual(sources(initial), [0, 1, 2, 3]);
});

test("extract, reverse, parity and reorder use workspace positions", () => {
  const pages = createDraft(5);
  assert.deepEqual(parityPositions(5, true), [0, 2, 4]);
  assert.deepEqual(parityPositions(5, false), [1, 3]);
  assert.deepEqual(sources(applyPageAction(pages, { type: "extract", positions: [4, 1] })), [1, 4]);
  assert.deepEqual(sources(applyPageAction(pages, { type: "reverse", positions: [0, 2, 4] })), [4, 1, 2, 3, 0]);
  const order = movePageOrder(5, [1, 2], 4);
  assert.deepEqual(order, [0, 3, 4, 1, 2]);
  assert.deepEqual(sources(applyPageAction(pages, { type: "reorder", order })), order);
  assert.throws(() => applyPageAction(pages, { type: "reorder", order: [0, 0, 1, 2, 3] }));
});

test("history records actions with a bounded cursor", () => {
  const entry = { action: { type: "delete", positions: [0] }, affectedIds: ["page-0"], timestamp: 1 };
  let history = emptyHistory();
  for (let i = 0; i < 110; i++) history = recordAction(history, entry);
  assert.equal(history.entries.length, 100);
  assert.equal(history.cursor, 100);
});
