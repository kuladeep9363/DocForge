# Page operations

The page operations engine transforms an ordered draft of page references. It never changes the source PDF. A reference identifies a source page, a unique occurrence and a clockwise rotation delta.

## Backend

Create a plan with `create_plan(page_count)`. Compose functions from `app.services.page_operations` and pass the resulting plan to `export_plan` from `app.services.pdf.export` while the source is open.

- Selection uses zero-based positions in the current plan. `select_ranges` and `parse_ranges` accept inclusive, one-based page numbers.
- Odd and even refer to displayed page numbers in the current plan.
- Reorder requires a full permutation of current positions. Duplicate inserts one copy immediately after each selected occurrence.
- Extraction follows the requested position order. Deletion may produce an empty plan. Export requires at least one page.
- Rotation accepts multiples of 90 degrees and adds to the source rotation during export.

## Browser

The Page Workspace keeps a local draft and exposes `onDraftChange` for future tool integration. Drag handles support pointer and keyboard reordering. Selected pages move together. Right-click a thumbnail or use its actions button for the context menu.

Use Shift for ranges, Ctrl/Command to toggle, Ctrl/Command+A to select all, Delete to remove, R and Shift+R to rotate, and Ctrl/Command+D to duplicate. The toolbar also supports extraction, reverse selection, and odd/even selection.

The history records actions and affected IDs with a bounded cursor. Move records retain the moved IDs and insertion anchor. Inverse replay and undo/redo controls are reserved for a later milestone. Reset draft restores the original page plan.

## Limits

The browser renders 48 page tiles per group and only draws visible thumbnails. Dragging is confined to the current group. Draft changes are not sent to the backend or downloaded. Future tools must translate the draft references and rotations into a backend plan and explicitly export it.
