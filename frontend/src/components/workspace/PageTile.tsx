import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreHorizontal } from "lucide-react";
import type { DraftPage } from "../../lib/pageOperations";
import type { PageMetrics } from "../../lib/pdfPages";
import { PdfCanvas } from "./PdfCanvas";

function LazyThumbnail({ document, page, width, onMetrics }: {
  document: PDFDocumentProxy; page: DraftPage; width: number;
  onMetrics: (index: number, metrics: PageMetrics) => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <span className="page-tile-image" ref={host} style={{ width, height: Math.round(width * 1.3) }}>
    {visible && <PdfCanvas document={document} pageNumber={page.sourceIndex + 1} width={width}
      rotation={page.rotation} thumbnail onMetrics={onMetrics}/>}
  </span>;
}

export function PageTile({ document, page, position, label, width, selected, active, editable, sortable = editable, onMetrics, onChoose, onKey, onMenu }: {
  document: PDFDocumentProxy; page: DraftPage; position: number; label?: string; width: number;
  selected: boolean; active: boolean; editable: boolean; sortable?: boolean;
  onMetrics: (index: number, metrics: PageMetrics) => void;
  onChoose: (position: number, event: MouseEvent) => void;
  onKey: (position: number, event: KeyboardEvent<HTMLButtonElement>) => void;
  onMenu: (position: number, x: number, y: number) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: page.id, disabled: !sortable });
  return <div ref={setNodeRef} className={`page-tile-wrap${isDragging ? " dragging" : ""}`}
    style={{ transform: CSS.Transform.toString(transform), transition }}>
    <button type="button" className={selected ? "page-tile selected" : "page-tile"} data-page-index={position}
      aria-label={`Page ${position + 1}${label ? `, label ${label}` : ""}`} aria-pressed={selected} tabIndex={active ? 0 : -1}
      onClick={event => onChoose(position, event)} onKeyDown={event => onKey(position, event)}
      onContextMenu={event => {
        if (!editable) return;
        event.preventDefault();
        onMenu(position, event.clientX, event.clientY);
      }}>
      <LazyThumbnail document={document} page={page} width={width} onMetrics={onMetrics}/>
      <small>{position + 1}{label ? ` · ${label}` : ""}</small>
    </button>
    {sortable && <button type="button" className="page-drag-handle" ref={setActivatorNodeRef}
      {...attributes} {...listeners} aria-label={`Reorder page ${position + 1}`} title="Drag to reorder">
      <GripVertical size={15}/>
    </button>}
    {editable && <button type="button" className="page-menu-trigger" aria-label={`Page ${position + 1} actions`}
      onClick={event => { const rect = event.currentTarget.getBoundingClientRect(); onMenu(position, rect.left, rect.bottom); }}>
      <MoreHorizontal size={16}/>
    </button>}
  </div>;
}
