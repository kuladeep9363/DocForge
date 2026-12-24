export type PageMetrics = { width: number; height: number; rotation: number };

export type PdfPageModel = {
  index: number;
  number: number;
  width?: number;
  height?: number;
  rotation?: number;
  label?: string;
  thumbnailReference: number;
  selected: boolean;
  originalOrder: number;
};

export function pageModel(index: number, selected: boolean, metrics?: PageMetrics, label?: string): PdfPageModel {
  return {
    index, number: index + 1, ...metrics, label, thumbnailReference: index,
    selected, originalOrder: index,
  };
}

export type PageSelection = { selected: Set<number>; active: number; anchor: number };
export type SelectionModifiers = { shift?: boolean; toggle?: boolean; focusOnly?: boolean };

export function selectPage(state: PageSelection, index: number, count: number, modifiers: SelectionModifiers = {}): PageSelection {
  if (index < 0 || index >= count) return state;
  if (modifiers.focusOnly) return { ...state, active: index };
  if (modifiers.shift) {
    const selected = modifiers.toggle ? new Set(state.selected) : new Set<number>();
    for (let i = Math.min(state.anchor, index); i <= Math.max(state.anchor, index); i++) selected.add(i);
    return { selected, active: index, anchor: state.anchor };
  }
  if (modifiers.toggle) {
    const selected = new Set(state.selected);
    if (selected.has(index)) selected.delete(index);
    else selected.add(index);
    return { selected, active: index, anchor: index };
  }
  return { selected: new Set([index]), active: index, anchor: index };
}

export function selectAllPages(count: number): Set<number> {
  const selected = new Set<number>();
  for (let index = 0; index < count; index++) selected.add(index);
  return selected;
}

/** Return source indices in workspace order, including repeated source pages. */
export function selectedPageIndices(selection: PageSelection, order?: readonly number[]): number[] {
  return [...selection.selected].sort((a, b) => a - b).map(position => order?.[position] ?? position);
}
