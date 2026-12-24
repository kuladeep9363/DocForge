from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class PageRef:
    id: str
    source_index: int
    rotation: int = 0  # Clockwise delta from the source page's rotation.


PagePlan = tuple[PageRef, ...]


def create_plan(page_count: int) -> PagePlan:
    if isinstance(page_count, bool) or not isinstance(page_count, int) or page_count < 0:
        raise ValueError("Page count must be a non-negative integer.")
    return tuple(PageRef(f"page-{index}", index) for index in range(page_count))


@dataclass(frozen=True)
class PageActionRecord:
    """History record for future replay/inverse support. No document bytes are retained."""
    kind: Literal["reorder", "rotate", "duplicate", "delete", "extract", "reverse"]
    affected_ids: tuple[str, ...]
    inverse_data: dict | None = None
