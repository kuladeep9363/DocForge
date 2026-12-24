import type { Tool } from "./tools";

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_FILES = 20;

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function validateSelection(file: Pick<File, "name" | "size">, tool: Pick<Tool, "supportedInput">): string | null {
  const extension = fileExtension(file.name);
  if (!tool.supportedInput.includes(extension)) return `Unsupported format. Choose ${tool.supportedInput.map(type => type.toUpperCase()).join(", ")}.`;
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "This file exceeds the 100 MB limit.";
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

