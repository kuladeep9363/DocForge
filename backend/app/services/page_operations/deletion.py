from collections.abc import Iterable

from .models import PagePlan
from .selection import select_indices


def delete_pages(pages: PagePlan, indices: Iterable[int]) -> PagePlan:
    selected = set(select_indices(len(pages), indices))
    return tuple(page for index, page in enumerate(pages) if index not in selected)
