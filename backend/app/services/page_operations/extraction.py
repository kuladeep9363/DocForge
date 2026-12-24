from collections.abc import Iterable

from .models import PagePlan
from .selection import select_indices


def extract_pages(pages: PagePlan, indices: Iterable[int]) -> PagePlan:
    """Return the selected plan in requested order without modifying the source."""
    return tuple(pages[index] for index in select_indices(len(pages), indices))
