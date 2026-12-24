import { FileText, GripVertical, RefreshCw, Trash2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { fileExtension, formatBytes } from "../../lib/fileValidation";
import { UploadStatus, type UploadPhase } from "./UploadStatus";

export type WorkspaceFile = {
  id: string;
  file: File;
  phase: UploadPhase;
  progress: number;
  mediaType?: string;
  error?: string;
  pageCount?: number;
  previewError?: string;
};

type Props = {
  files: WorkspaceFile[];
  selected: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onReplace: (id: string) => void;
  onReorder?: (from: string, to: string) => void;
  locked?: boolean;
};

function FileRow({ item, selected, onSelect, onRemove, onReplace, sortable, locked }: {
  item: WorkspaceFile; selected: boolean; onSelect: Props["onSelect"]; onRemove: Props["onRemove"];
  onReplace: Props["onReplace"]; sortable: boolean; locked: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled: !sortable || locked });
  return <li ref={setNodeRef} className={`${selected ? "selected" : ""} ${isDragging ? "file-dragging" : ""}`}
    style={{ transform: CSS.Transform.toString(transform), transition }}>
    {sortable && <button type="button" ref={setActivatorNodeRef} className="file-drag-handle" disabled={locked}
      {...attributes} {...listeners} aria-label={`Reorder ${item.file.name}`}><GripVertical size={18}/></button>}
    <button type="button" className="file-select" aria-pressed={selected} onClick={() => onSelect(item.id)}>
      <FileText size={19}/><span><strong>{item.file.name}</strong><small>
        {fileExtension(item.file.name).toUpperCase()} · {formatBytes(item.file.size)}{item.pageCount !== undefined ? ` · ${item.pageCount} ${item.pageCount === 1 ? "page" : "pages"}` : ""}
      </small></span>
    </button>
    <UploadStatus phase={item.phase} progress={item.progress} error={item.error}/>
    <div className="file-actions">
      <button type="button" className="icon-button" disabled={locked} aria-label={`Replace ${item.file.name}`} onClick={() => onReplace(item.id)}><RefreshCw size={16}/></button>
      <button type="button" className="icon-button" disabled={locked} aria-label={`Remove ${item.file.name}`} onClick={() => onRemove(item.id)}><Trash2 size={16}/></button>
    </div>
  </li>;
}

export function FileList({ files, selected, onSelect, onRemove, onReplace, onReorder, locked = false }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const list = <ul className="file-list">{files.map(item => <FileRow key={item.id} item={item}
    selected={selected === item.id} onSelect={onSelect} onRemove={onRemove} onReplace={onReplace}
    sortable={!!onReorder} locked={locked}/>)}</ul>;
  if (!onReorder) return list;
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id));
  }}><SortableContext items={files.map(item => item.id)} strategy={verticalListSortingStrategy}>{list}</SortableContext></DndContext>;
}
