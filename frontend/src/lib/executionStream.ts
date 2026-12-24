export type ExecutionFrame = { kind: "event"; value: Record<string, unknown> } | { kind: "data"; value: ArrayBuffer };

/** Decode frames across arbitrary network chunk boundaries. */
export async function* decodeExecutionStream(stream: ReadableStream<Uint8Array>): AsyncGenerator<ExecutionFrame> {
  const reader = stream.getReader();
  const header = new Uint8Array(5);
  let headerUsed = 0;
  let payload: Uint8Array | null = null;
  let used = 0;
  let kind = 0;
  let ended = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) { ended = true; break; }
      let offset = 0;
      while (offset < value.length) {
        if (!payload) {
          const take = Math.min(5 - headerUsed, value.length - offset);
          header.set(value.subarray(offset, offset + take), headerUsed);
          headerUsed += take;
          offset += take;
          if (headerUsed < 5) continue;
          kind = header[0];
          const length = new DataView(header.buffer).getUint32(1);
          if (kind > 1 || length === 0 || length > 1024 * 1024) throw new Error("Invalid execution response.");
          payload = new Uint8Array(length);
          used = 0;
        }
        const take = Math.min(payload.length - used, value.length - offset);
        payload.set(value.subarray(offset, offset + take), used);
        used += take;
        offset += take;
        if (used === payload.length) {
          if (kind === 1) yield { kind: "data", value: payload.buffer as ArrayBuffer };
          else {
            const event: unknown = JSON.parse(new TextDecoder().decode(payload));
            if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error("Invalid execution response.");
            yield { kind: "event", value: event as Record<string, unknown> };
          }
          payload = null;
          headerUsed = 0;
        }
      }
    }
    if (payload || headerUsed) throw new Error("The result transfer was interrupted. Please try again.");
  } finally {
    if (!ended) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
