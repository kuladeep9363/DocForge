from collections.abc import Iterable
from dataclasses import replace
from uuid import uuid4

from .models import PagePlan
from .selection import select_indices


def duplicate_pages(pages: PagePlan, indices: Iterable[int]) -> PagePlan:
    selected = set(select_indices(len(pages), indices))
    result = []
    for index, page in enumerate(pages):
        result.append(page)
        if index in selected:
            result.append(replace(page, id=uuid4().hex))
    return tuple(result)
