import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkspaceFile } from "../components/upload/FileList";
import { apiUrl } from "../lib/api";
import { decodeExecutionStream } from "../lib/executionStream";

export type ExecutionResult = { url: string; filename: string; size: number; summary: {
  pages?: number; files?: number; original_bytes?: number; output_bytes?: number;
  metadata?: Record<string, string | number>;
  review?: boolean; indices?: number[];
  images?: { xref: number; pages: number[]; thumbnail: string }[];
  failed?: number;
  batch_results?: { file: string; output?: string; status: "completed" | "failed"; message?: string }[];
} };
export type ExecutionState = {
  phase: "idle" | "sending" | "running" | "complete" | "error";
  progress: number;
  message: string;
  result?: ExecutionResult;
};
type Event = {
  type: string; percent?: number; message?: string; filename?: string; media_type?: string;
  size?: number; summary?: ExecutionResult["summary"]; data?: string;
};
const idle: ExecutionState = { phase: "idle", progress: 0, message: "" };

export function downloadResult(result: ExecutionResult) {
  const link = document.createElement("a");
  link.href = result.url;
  link.download = result.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function useToolExecution(toolId: string, fileKey: string) {
  const [state, setState] = useState<ExecutionState>(idle);
  const controller = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);
  const release = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  }, []);

  useEffect(() => {
    release();
    setState(idle);
    return release;
  }, [fileKey, toolId, release]);

  const reset = useCallback(() => { release(); setState(idle); }, [release]);

  async function run(files: WorkspaceFile[], options: Record<string, unknown>, autoDownload = true) {
    release();
    const abort = new AbortController();
    controller.current = abort;
    setState({ phase: "sending", progress: 0, message: "Sending files for processing" });
    try {
      const form = new FormData();
      files.forEach(item => form.append("files", item.file));
      form.append("options", JSON.stringify(options));
      const response = await fetch(apiUrl(`execute/${encodeURIComponent(toolId)}`), { method: "POST", body: form, signal: abort.signal });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error?.message || "The operation could not be started.");
      }
      if (!response.body) throw new Error("The server did not return a result stream.");
      let result: Event | undefined;
      let complete = false;
      const chunks: ArrayBuffer[] = [];
      for await (const frame of decodeExecutionStream(response.body)) {
        if (frame.kind === "data") {
          if (!result || complete) throw new Error("Invalid execution response.");
          chunks.push(frame.value);
          continue;
        }
        const event = frame.value as Event;
        if (event.type === "error") throw new Error(event.message || "The operation failed.");
        if (event.type === "progress") setState({ phase: "running", progress: event.percent ?? 0, message: event.message || "Processing" });
        if (event.type === "result") result = event;
        if (event.type === "complete") complete = true;
      }
      if (!complete || !result?.filename || result.size === undefined) throw new Error("The result transfer was interrupted. Please try again.");
      const blob = new Blob(chunks, { type: result.media_type || "application/octet-stream" });
      if (blob.size !== result.size) throw new Error("The result transfer was incomplete. Please try again.");
      if (abort.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      objectUrl.current = url;
      const output: ExecutionResult = { url, filename: result.filename, size: blob.size, summary: result.summary || {} };
      setState({ phase: "complete", progress: 100, message: "Result ready", result: output });
      if (autoDownload && toolId !== "metadata") downloadResult(output);
    } catch (error) {
      if (!abort.signal.aborted) setState({ phase: "error", progress: 0,
        message: error instanceof TypeError
          ? "Cannot reach the document service. Check your connection and try again."
          : error instanceof Error ? error.message : "The operation failed. Please try again." });
    } finally {
      if (controller.current === abort) controller.current = null;
    }
  }

  return { ...state, run, reset };
}
