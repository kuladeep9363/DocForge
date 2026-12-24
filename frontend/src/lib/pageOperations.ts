export type DraftPage = { id: string; sourceIndex: number; rotation: number };
export type PageAction =
  | { type: "delete" | "duplicate" | "extract" | "reverse"; positions: number[] }
  | { type: "rotate"; positions: number[]; degrees: number }
  | { type: "reorder"; order: number[] };

export type PageHistoryEntry = {
  action: PageAction | { type: "move"; pageIds: string[]; beforeId: string | null };
  affectedIds: string[];
  timestamp: number;
  inverseData?: unknown;
};
export type PageHistory = { entries: PageHistoryEntry[]; cursor: number };
export const emptyHistory = (): PageHistory => ({ entries: [], cursor: 0 });

export function recordAction(history: PageHistory, entry: PageHistoryEntry): PageHistory {
  const entries = [...history.entries.slice(0, history.cursor), entry].slice(-100);
  return { entries, cursor: entries.length };
}

export function createDraft(count: number, order?: readonly number[]): DraftPage[] {
  if (!Number.isInteger(count) || count < 0) throw new RangeError("Invalid page count.");
  const indices = order ?? Array.from({ length: count }, (_, index) => index);
  return indices.map((sourceIndex, position) => {
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= count) throw new RangeError("Invalid source page.");
    return { id: `page-${position}`, sourceIndex, rotation: 0 };
  });
}

export function validPositions(count: number, positions: Iterable<number>): number[] {
  const result = new Set<number>();
  for (const position of positions) {
    if (!Number.isInteger(position) || position < 0 || position >= count) throw new RangeError("Invalid page position.");
    result.add(position);
  }
  return [...result].sort((a, b) => a - b);
}

export function parityPositions(count: number, odd: boolean): number[] {
  const result: number[] = [];
  for (let index = odd ? 0 : 1; index < count; index += 2) result.push(index);
  return result;
}

export function applyPageAction(pages: readonly DraftPage[], action: PageAction): DraftPage[] {
  if (action.type === "reorder") {
    const positions = validPositions(pages.length, action.order);
    if (positions.length !== pages.length || action.order.length !== pages.length) throw new RangeError("Order must be a permutation.");
    return action.order.map(index => pages[index]);
  }
  const positions = validPositions(pages.length, action.positions);
  const selected = new Set(positions);
  switch (action.type) {
    case "delete": return pages.filter((_, index) => !selected.has(index));
    case "extract": return positions.map(index => pages[index]);
    case "rotate":
      if (!Number.isInteger(action.degrees) || action.degrees % 90) throw new RangeError("Rotation must use 90-degree steps.");
      return pages.map((page, index) => selected.has(index) ? { ...page, rotation: ((page.rotation + action.degrees) % 360 + 360) % 360 } : page);
    case "reverse": {
      const result = [...pages];
      positions.forEach((position, index) => { result[position] = pages[positions[positions.length - 1 - index]]; });
      return result;
    }
    case "duplicate": {
      const ids = new Set(pages.map(page => page.id));
      const result: DraftPage[] = [];
      pages.forEach((page, index) => {
        result.push(page);
        if (!selected.has(index)) return;
        let suffix = 1;
        while (ids.has(`${page.id}-copy-${suffix}`)) suffix++;
        const id = `${page.id}-copy-${suffix}`;
        ids.add(id);
        result.push({ ...page, id });
      });
      return result;
    }
  }
}

/** Move a selected block before or after the drop target, preserving its order. */
export function movePageOrder(count: number, positions: Iterable<number>, target: number): number[] {
  const moving = validPositions(count, positions);
  validPositions(count, [target]);
  const selected = new Set(moving);
  const rest = Array.from({ length: count }, (_, index) => index).filter(index => !selected.has(index));
  if (!moving.length || selected.has(target)) return Array.from({ length: count }, (_, index) => index);
  const insertion = rest.indexOf(target) + (moving[0] < target ? 1 : 0);
  return [...rest.slice(0, insertion), ...moving, ...rest.slice(insertion)];
}
