from collections.abc import Iterable

from .models import PagePlan
from .selection import select_indices


def reverse_pages(pages: PagePlan) -> PagePlan:
    return pages[::-1]


def reverse_selection(pages: PagePlan, indices: Iterable[int]) -> PagePlan:
    positions = sorted(select_indices(len(pages), indices))
    result = list(pages)
    for destination, source in zip(positions, reversed(positions)):
        result[destination] = pages[source]
    return tuple(result)
