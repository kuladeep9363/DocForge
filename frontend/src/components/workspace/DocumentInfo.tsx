import { fileExtension, formatBytes } from "../../lib/fileValidation";
import type { WorkspaceFile } from "../upload/FileList";

export function DocumentInfo({ item }: { item: WorkspaceFile }) {
  const rows = [
    ["Filename", item.file.name],
    ["Extension", fileExtension(item.file.name).toUpperCase()],
    ["Size", formatBytes(item.file.size)],
    ["File type", item.mediaType || item.file.type || "Unknown"],
    ["Pages", item.pageCount?.toString() ?? "—"],
    ["Status", item.previewError ? "Preview unavailable" : item.phase === "ready" ? "Validated" : item.phase],
  ];
  return <section className="workspace-panel document-info" aria-label="Document information">
    <h2>Document information</h2>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

