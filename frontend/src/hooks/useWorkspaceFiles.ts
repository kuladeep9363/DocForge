import { useCallback, useEffect, useRef, useState } from "react";
import type { Tool } from "../lib/tools";
import { MAX_FILES, validateSelection } from "../lib/fileValidation";
import type { WorkspaceFile } from "../components/upload/FileList";
import { apiUrl } from "../lib/api";

let nextId = 0;

export function useWorkspaceFiles(tool: Tool) {
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const requests = useRef(new Map<string, XMLHttpRequest>());

  const update = useCallback((id: string, changes: Partial<WorkspaceFile>) => {
    setFiles(current => current.map(file => file.id === id ? { ...file, ...changes } : file));
  }, []);

  useEffect(() => {
    const active = requests.current;
    return () => { active.forEach(request => request.abort()); active.clear(); };
  }, []);

  useEffect(() => {
    const active = requests.current;
    for (const item of files) {
      if (active.size >= 2) break;
      if (item.phase !== "queued" || active.has(item.id)) continue;
      const request = new XMLHttpRequest();
      active.set(item.id, request);
      update(item.id, { phase: "uploading" });
      request.open("POST", apiUrl("files/validate"));
      request.responseType = "json";
      request.upload.onprogress = event => {
        if (event.lengthComputable) update(item.id, { progress: Math.round(event.loaded / event.total * 100) });
      };
      request.upload.onload = () => update(item.id, { phase: "validating", progress: 100 });
      const finish = () => active.delete(item.id);
      request.onload = () => {
        finish();
        if (request.status >= 200 && request.status < 300 && request.response?.status === "validated") {
          update(item.id, { phase: "ready", progress: 100, mediaType: request.response?.media_type,
            pageCount: request.response?.page_count });
        } else {
          update(item.id, { phase: "error", error: request.response?.error?.message || "Validation failed. Please try again." });
        }
      };
      request.onerror = () => {
        finish();
        update(item.id, { phase: "error", error: "Cannot reach the validation service. Check the connection and replace the file to retry." });
      };
      const form = new FormData();
      form.append("file", item.file);
      if (tool.executable && tool.id !== "batch" && tool.supportedInput.length === 1 && tool.supportedInput[0] === "pdf") form.append("pdf_details", "true");
      request.send(form);
    }
  }, [files, update, tool]);

  function addFiles(incoming: File[], replaceId?: string) {
    const messages: string[] = [];
    if (!incoming.length) return;
    if ((tool.selection === "single" || replaceId) && incoming.length > 1) {
      setIssues(["Select one file for this action."]);
      return;
    }
    const valid = incoming.filter(file => {
      const error = validateSelection(file, tool);
      if (error) messages.push(`${file.name}: ${error}`);
      return !error;
    });
    const existing = replaceId ? files.filter(item => item.id !== replaceId) : tool.selection === "single" ? [] : files;
    const accepted: WorkspaceFile[] = [];
    for (const file of valid) {
      if (existing.length + accepted.length >= (tool.selection === "multiple" ? MAX_FILES : 1)) {
        messages.push("The file limit has been reached."); break;
      }
      if ([...existing, ...accepted].some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) {
        messages.push(`${file.name} is already selected.`); continue;
      }
      accepted.push({ id: String(++nextId), file, phase: "queued", progress: 0 });
    }
    setIssues(messages);
    if (!accepted.length) return;
    const removed = replaceId ? [replaceId] : tool.selection === "single" ? files.map(item => item.id) : [];
    removed.forEach(id => { requests.current.get(id)?.abort(); requests.current.delete(id); });
    setFiles(replaceId
      ? files.flatMap(item => item.id === replaceId ? accepted : [item])
      : [...existing, ...accepted]);
    setSelected(accepted[0].id);
  }

  function remove(id: string) {
    requests.current.get(id)?.abort();
    requests.current.delete(id);
    const remaining = files.filter(item => item.id !== id);
    setFiles(remaining);
    if (selected === id) setSelected(remaining[0]?.id ?? null);
    setIssues([]);
  }

  function reorder(fromId: string, toId: string) {
    setFiles(previous => {
      const from = previous.findIndex(item => item.id === fromId);
      const to = previous.findIndex(item => item.id === toId);
      if (from < 0 || to < 0 || from === to) return previous;
      const next = [...previous];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  const setPreviewInfo = useCallback((id: string, info: Pick<WorkspaceFile, "pageCount" | "previewError">) => {
    update(id, info);
  }, [update]);

  return { files, selected, setSelected, issues, addFiles, remove, reorder, setPreviewInfo };
}

