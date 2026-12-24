import test from "node:test";
import assert from "node:assert/strict";
import { fileExtension, formatBytes, MAX_FILE_BYTES, validateSelection } from "../src/lib/fileValidation.ts";
import { tools } from "../src/lib/tools.ts";

test("every registry input is accepted by its workspace", () => {
  for (const tool of tools) {
    assert.ok(["single", "multiple"].includes(tool.selection));
    for (const extension of tool.supportedInput) {
      assert.equal(validateSelection({ name: `sample.${extension}`, size: 10 }, tool), null);
    }
  }
});

test("selection rejects unsupported, empty and oversized files", () => {
  const tool = tools.find(item => item.id === "merge-pdf");
  assert.match(validateSelection({ name: "notes.txt", size: 10 }, tool), /Unsupported/);
  assert.match(validateSelection({ name: "notes.pdf", size: 0 }, tool), /empty/);
  assert.match(validateSelection({ name: "notes.pdf", size: MAX_FILE_BYTES + 1 }, tool), /100 MB/);
  assert.equal(fileExtension("NOTES.PDF"), "pdf");
  assert.equal(formatBytes(1024), "1.0 KB");
});
