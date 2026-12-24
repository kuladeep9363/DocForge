import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { pageModel, selectAllPages, selectPage, type PageMetrics, type PageSelection } from "../../lib/pdfPages";
import { applyPageAction, createDraft, emptyHistory, movePageOrder, parityPositions, recordAction,
  type DraftPage, type PageAction, type PageHistory } from "../../lib/pageOperations";
import { PageTile } from "./PageTile";
import { PageActions, PageContextMenu, type PageCommand } from "./PageActions";
import { PdfCanvas } from "./PdfCanvas";

const WINDOW_SIZE = 48;
type Draft = { pages: DraftPage[]; history: PageHistory };
const initialSelection = (): PageSelection => ({ selected: new Set(), active: 0, anchor: 0 });

/** Edits are local page plans. The PDF source is never changed. */
export function PageWorkspace({ document, pageOrder, editable = true, reorderOnly = false, previewRotation = 0, suggestedSelection, onSelectionChange, onDraftChange }: {
  document: PDFDocumentProxy;
  pageOrder?: readonly number[];
  editable?: boolean;
  reorderOnly?: boolean;
  previewRotation?: number;
  suggestedSelection?: readonly number[];
  onSelectionChange?: (selection: PageSelection) => void;
  onDraftChange?: (pages: readonly DraftPage[], history: PageHistory) => void;
}) {
  const initial = useMemo(() => createDraft(document.numPages, pageOrder), [document, pageOrder]);
  const [draft, setDraft] = useState<Draft>(() => ({ pages: initial, history: emptyHistory() }));
  const [selection, setSelection] = useState<PageSelection>(initialSelection);
  const [metrics, setMetrics] = useState<Map<number, PageMetrics>>(() => new Map());
  const [labels, setLabels] = useState<string[] | null>(null);
  const [tileWidth, setTileWidth] = useState(104);
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(480);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const focusPending = useRef(false);
  const callbacks = useRef({ onSelectionChange, onDraftChange });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const count = draft.pages.length;
  const start = Math.floor(selection.active / WINDOW_SIZE) * WINDOW_SIZE;
  const positions = useMemo(() => Array.from({ length: Math.max(0, Math.min(WINDOW_SIZE, count - start)) },
    (_, index) => start + index), [count, start]);
  const ids = useMemo(() => positions.map(index => draft.pages[index].id), [positions, draft.pages]);

  useEffect(() => { callbacks.current = { onSelectionChange, onDraftChange }; }, [onSelectionChange, onDraftChange]);
  useEffect(() => { callbacks.current.onSelectionChange?.(selection); }, [selection]);
  useEffect(() => {
    if (suggestedSelection) setSelection(previous => ({
      ...previous, active: suggestedSelection.find(index => index >= 0 && index < document.numPages) ?? 0,
      selected: new Set(suggestedSelection.filter(index => index >= 0 && index < document.numPages))
    }));
  }, [suggestedSelection, document]);
  useEffect(() => { callbacks.current.onDraftChange?.(draft.pages, draft.history); }, [draft]);
  useEffect(() => {
    setDraft({ pages: initial, history: emptyHistory() });
    setSelection(initialSelection());
    setMetrics(new Map());
    setMenu(null);
  }, [initial]);
  useEffect(() => {
    let cancelled = false;
    document.getPageLabels().then(value => { if (!cancelled) setLabels(value); }).catch(() => {});
    return () => { cancelled = true; };
  }, [document]);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width;
      if (width) setFitWidth(Math.min(800, Math.max(120, Math.floor(width - 32))));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [count > 0]);

  const recordMetrics = useCallback((index: number, value: PageMetrics) => {
    setMetrics(previous => {
      const old = previous.get(index);
      if (old && old.width === value.width && old.height === value.height && old.rotation === value.rotation) return previous;
      const next = new Map(previous).set(index, value);
      if (next.size > 256) next.delete(next.keys().next().value!);
      return next;
    });
  }, []);

  useEffect(() => {
    const item = grid.current?.querySelector<HTMLButtonElement>(`[data-page-index="${selection.active}"]`);
    const container = scroller.current;
    if (!item || !container) return;
    const bounds = item.getBoundingClientRect();
    const area = container.getBoundingClientRect();
    if (bounds.top < area.top) container.scrollTop -= area.top - bounds.top;
    else if (bounds.bottom > area.bottom) container.scrollTop += bounds.bottom - area.bottom;
    if (focusPending.current) { item.focus({ preventScroll: true }); focusPending.current = false; }
  }, [selection.active, start, tileWidth]);

  function navigate(index: number) {
    setSelection(previous => selectPage(previous, Math.max(0, Math.min(count - 1, index)), count, { focusOnly: true }));
  }
  function choose(index: number, event: MouseEvent) {
    setSelection(previous => selectPage(previous, index, count, { shift: event.shiftKey, toggle: event.ctrlKey || event.metaKey }));
  }
  function commit(action: PageAction, movingIds: string[] = []) {
    const pages = applyPageAction(draft.pages, action);
    if (pages.length === draft.pages.length && pages.every((page, i) => page === draft.pages[i])) return;
    const affected = action.type === "reorder" ? movingIds
      : action.positions.map(index => draft.pages[index].id);
    let historyAction: Parameters<typeof recordAction>[1]["action"] = action;
    if (action.type === "reorder") {
      const moving = new Set(movingIds);
      let last = -1;
      pages.forEach((page, index) => { if (moving.has(page.id)) last = index; });
      historyAction = { type: "move", pageIds: movingIds, beforeId: pages[last + 1]?.id ?? null };
    }
    const history = recordAction(draft.history, { action: historyAction, affectedIds: affected, timestamp: Date.now() });
    const selectedIds = new Set([...selection.selected].map(index => draft.pages[index]?.id));
    const activeId = draft.pages[selection.active]?.id;
    const selected = new Set<number>();
    let active = -1;
    pages.forEach((page, index) => {
      if (selectedIds.has(page.id)) selected.add(index);
      if (page.id === activeId) active = index;
    });
    if (active < 0) active = Math.max(0, Math.min(selection.active, pages.length - 1));
    if (!selected.size && pages.length && selection.selected.size) selected.add(active);
    setDraft({ pages, history });
    setSelection({ selected, active, anchor: active });
  }
  function command(command: PageCommand) {
    if (command === "odd" || command === "even") {
      setSelection(previous => ({ ...previous, selected: new Set(parityPositions(count, command === "odd")) }));
      return;
    }
    const selected = [...selection.selected].sort((a, b) => a - b);
    if (!selected.length) return;
    if (command === "rotateLeft" || command === "rotateRight")
      commit({ type: "rotate", positions: selected, degrees: command === "rotateLeft" ? -90 : 90 });
    else commit({ type: command, positions: selected });
  }
  function openMenu(index: number, x: number, y: number) {
    if (!selection.selected.has(index)) setSelection(previous => selectPage(previous, index, count));
    else navigate(index);
    setMenu({ x, y });
  }
  function handleKey(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    const columns = grid.current ? getComputedStyle(grid.current).gridTemplateColumns.split(" ").length : 1;
    const targets: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - columns, ArrowDown: index + columns, Home: 0, End: count - 1 };
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      setSelection(previous => ({ ...previous, selected: selectAllPages(count) }));
    } else if (editable && event.shiftKey && event.key === "F10") {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      openMenu(index, rect.left, rect.bottom);
    } else if (editable && (event.key === "Delete" || event.key === "Backspace" || event.key.toLowerCase() === "r" ||
      ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d"))) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "r") return;
      event.preventDefault();
      const selected = selection.selected.has(index) ? [...selection.selected] : [index];
      if (event.key === "Delete" || event.key === "Backspace") commitFor("delete", selected);
      else if (event.key.toLowerCase() === "d") commitFor("duplicate", selected);
      else commitFor(event.shiftKey ? "rotateLeft" : "rotateRight", selected);
    } else if (event.key in targets) {
      event.preventDefault();
      const target = Math.max(0, Math.min(count - 1, targets[event.key]));
      if (target === index) return;
      focusPending.current = true;
      setSelection(previous => selectPage(previous, target, count, { shift: event.shiftKey,
        toggle: event.ctrlKey || event.metaKey, focusOnly: (event.ctrlKey || event.metaKey) && !event.shiftKey }));
    } else if (event.key === " ") {
      event.preventDefault();
      setSelection(previous => selectPage(previous, index, count, { toggle: true }));
    }
  }
  function commitFor(command: "delete" | "duplicate" | "rotateLeft" | "rotateRight", positions: number[]) {
    if (command === "rotateLeft" || command === "rotateRight")
      commit({ type: "rotate", positions, degrees: command === "rotateLeft" ? -90 : 90 });
    else commit({ type: command, positions });
  }
  function dragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    const from = draft.pages.findIndex(page => page.id === event.active.id);
    const to = draft.pages.findIndex(page => page.id === event.over?.id);
    if (from < 0 || to < 0) return;
    const moving = selection.selected.has(from) ? selection.selected : [from];
    const movingIds = [...moving].sort((a, b) => a - b).map(index => draft.pages[index].id);
    commit({ type: "reorder", order: movePageOrder(count, moving, to) }, movingIds);
  }

  return <div className="page-workspace">
    <div className="page-workspace-toolbar">
      <strong>Pages <span>{count}</span></strong>
      <div className="page-workspace-actions">
        <button className="text-link" disabled={!count} onClick={() => setSelection(previous => ({ ...previous, selected: selectAllPages(count) }))}>Select all</button>
        <button className="text-link" onClick={() => setSelection(previous => ({ ...previous, selected: new Set() }))}>Deselect all</button>
        <label className="thumbnail-size">Thumbnail size
          <input type="range" min="72" max="180" step="8" value={tileWidth} onChange={event => setTileWidth(Number(event.target.value))}/>
        </label>
      </div>
    </div>
    <p className="selection-summary" role="status">{selection.selected.size} selected · Shift for ranges · Ctrl/⌘ to toggle</p>
    {editable && !reorderOnly && <>
      <PageActions selectedCount={selection.selected.size} onCommand={command}/>
      <div className="draft-note"><span>Local draft · Original PDF stays unchanged</span>
        {draft.history.entries.length > 0 && <button className="text-link" onClick={() => {
          setDraft({ pages: initial, history: emptyHistory() }); setSelection(initialSelection());
        }}>Reset draft</button>}
      </div>
    </>}
    {reorderOnly && draft.history.entries.length > 0 && <div className="draft-note">
      <span>Page order preview</span><button className="text-link" onClick={() => {
        setDraft({ pages: initial, history: emptyHistory() }); setSelection(initialSelection());
      }}>Reset order</button>
    </div>}
    {count ? <>
      <div className="page-grid-scroll" ref={scroller}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            <div className="page-grid" ref={grid} role="group" aria-label="PDF pages" style={{ "--tile-width": `${tileWidth}px` } as CSSProperties}>
              {positions.map(position => {
                const page = draft.pages[position];
                const model = pageModel(page.sourceIndex, selection.selected.has(position), metrics.get(page.sourceIndex), labels?.[page.sourceIndex]);
                const shownPage = selection.selected.has(position) && previewRotation
                  ? { ...page, rotation: (page.rotation + previewRotation + 360) % 360 } : page;
                return <PageTile key={page.id} document={document} page={shownPage} position={position} label={model.label}
                  width={tileWidth} selected={model.selected} active={position === selection.active} editable={editable && !reorderOnly} sortable={editable || reorderOnly}
                  onMetrics={recordMetrics} onChoose={choose} onKey={handleKey} onMenu={openMenu}/>;
              })}
            </div>
          </SortableContext>
        </DndContext>
      </div>
      {count > WINDOW_SIZE && <div className="thumbnail-paging">
        <button className="text-link" disabled={start === 0} onClick={() => navigate(start - WINDOW_SIZE)}>Previous group</button>
        <small>Pages {start + 1}–{Math.min(count, start + WINDOW_SIZE)}</small>
        <button className="text-link" disabled={start + WINDOW_SIZE >= count} onClick={() => navigate(start + WINDOW_SIZE)}>Next group</button>
      </div>}
      <div className="preview-toolbar">
        <div className="preview-control-group">
          <button className="icon-button" aria-label="Previous page" disabled={selection.active === 0} onClick={() => navigate(selection.active - 1)}><ChevronLeft size={16}/></button>
          <span>Page {selection.active + 1} / {count}</span>
          <button className="icon-button" aria-label="Next page" disabled={selection.active === count - 1} onClick={() => navigate(selection.active + 1)}><ChevronRight size={16}/></button>
        </div>
        <div className="preview-control-group">
          <button className="icon-button" aria-label="Zoom out" disabled={zoom <= .75} onClick={() => setZoom(value => Math.max(.75, value - .25))}><Minus size={16}/></button>
          <span>{Math.round(zoom * 100)}%</span>
          <button className="icon-button" aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(value => Math.min(2, value + .25))}><Plus size={16}/></button>
        </div>
      </div>
      <div className="pdf-viewport" ref={viewport}><PdfCanvas document={document}
        pageNumber={draft.pages[selection.active].sourceIndex + 1}
        rotation={draft.pages[selection.active].rotation + (selection.selected.has(selection.active) ? previewRotation : 0)}
        width={Math.round(fitWidth * zoom)}/></div>
    </> : <p className="preview-message">The draft has no pages. Reset the draft to restore the original.</p>}
    {menu && <PageContextMenu {...menu} onCommand={command} onClose={() => setMenu(null)}/>}
  </div>;
}
