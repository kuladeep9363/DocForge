from collections.abc import Iterable

from app.errors import WorkspaceError
from .models import PagePlan
from .selection import select_indices


def reorder_pages(pages: PagePlan, order: Iterable[int]) -> PagePlan:
    """Reorder by a full permutation of current zero-based positions."""
    requested = tuple(order)
    positions = select_indices(len(pages), requested)
    if len(requested) != len(pages) or len(positions) != len(pages):
        raise WorkspaceError("invalid_order", "Page order must contain every position exactly once.")
    return tuple(pages[index] for index in positions)
