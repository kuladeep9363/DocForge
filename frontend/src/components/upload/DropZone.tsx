import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

type Props = {
  onBrowse: () => void;
  onFiles: (files: File[]) => void;
  formats: readonly string[];
  multiple: boolean;
  compact?: boolean;
  disabled?: boolean;
};

export function DropZone({ onBrowse, onFiles, formats, multiple, compact = false, disabled = false }: Props) {
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  return <button type="button" disabled={disabled} onClick={onBrowse} className={`drop-zone ${dragging ? "dragging" : ""} ${compact ? "compact" : ""}`}
    onDragEnter={event => {
      event.preventDefault();
      if (event.dataTransfer.types.includes("Files")) { depth.current++; setDragging(true); }
    }}
    onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }}
    onDragLeave={event => {
      event.preventDefault();
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setDragging(false);
    }}
    onDrop={event => {
      event.preventDefault(); depth.current = 0; setDragging(false);
      onFiles(Array.from(event.dataTransfer.files));
    }}>
    <span className="drop-icon"><UploadCloud size={24}/></span>
    <strong>{compact ? (multiple ? "Add another file" : "Replace file") : (multiple ? "Drop files here" : "Drop a file here")}</strong>
    <span className="drop-description">or <span className="browse-link">{multiple ? "browse files" : "browse file"}</span></span>
    <small>{formats.map(format => format.toUpperCase()).join(", ")} · 100 MB per file{multiple ? " · Up to 20 files" : ""}</small>
  </button>;
}

