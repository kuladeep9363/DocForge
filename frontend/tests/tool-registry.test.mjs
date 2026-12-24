import test from "node:test";
import assert from "node:assert/strict";
import { categories, searchTools, tools } from "../src/lib/tools.ts";

test("tool definitions have unique IDs and routes", () => {
  assert.equal(new Set(tools.map(tool => tool.id)).size, tools.length);
  assert.equal(new Set(tools.map(tool => tool.route)).size, tools.length);
  for (const tool of tools) {
    assert.equal(tool.route, `/tools/${tool.id}`);
    assert.ok(categories.includes(tool.category));
    assert.ok(tool.name && tool.description && tool.icon);
    assert.ok(tool.keywords.length && tool.supportedInput.length);
    assert.ok(tool.inputFormat && tool.outputFormat);
  }
});

test("search uses names, keywords and supported formats", () => {
  assert.ok(searchTools("merge").some(tool => tool.id === "merge-pdf"));
  assert.ok(searchTools("join").some(tool => tool.id === "merge-pdf"));
  assert.ok(searchTools("pptx").some(tool => tool.id === "pdf-powerpoint"));
  assert.equal(searchTools("unmatched-query").length, 0);
  assert.equal(searchTools("").length, tools.length);
});
