import test from "node:test";
import assert from "node:assert/strict";
import { decodeExecutionStream } from "../src/lib/executionStream.ts";

function frame(kind, payload) {
  const bytes = new Uint8Array(payload.length + 5);
  bytes[0] = kind;
  new DataView(bytes.buffer).setUint32(1, payload.length);
  bytes.set(payload, 5);
  return bytes;
}
const json = value => new TextEncoder().encode(JSON.stringify(value));
function stream(bytes, step) {
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += step) controller.enqueue(bytes.slice(i, i + step));
      controller.close();
    }
  });
}
async function collect(input) {
  const result = [];
  for await (const item of decodeExecutionStream(input)) result.push(item);
  return result;
}

test("decodes control and binary frames across arbitrary network boundaries", async () => {
  const frames = [frame(0, json({ type: "result", filename: "merged.pdf" })),
    frame(1, Uint8Array.of(0, 10, 255)), frame(0, json({ type: "complete" }))];
  const bytes = Uint8Array.from(frames.flatMap(frame => [...frame]));
  for (const step of [1, 4, 17, bytes.length]) {
    const decoded = await collect(stream(bytes, step));
    assert.deepEqual(decoded[0], { kind: "event", value: { type: "result", filename: "merged.pdf" } });
    assert.deepEqual([...new Uint8Array(decoded[1].value)], [0, 10, 255]);
    assert.deepEqual(decoded[2], { kind: "event", value: { type: "complete" } });
  }
});

test("rejects truncated and invalid frames", async () => {
  const valid = frame(0, json({ type: "complete" }));
  await assert.rejects(collect(stream(valid.slice(0, -1), 3)));
  await assert.rejects(collect(stream(valid.slice(0, 3), 3)));
  const invalid = frame(2, Uint8Array.of(1));
  await assert.rejects(collect(stream(invalid, 5)));
});
