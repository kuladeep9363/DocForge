from collections.abc import Iterable
from dataclasses import replace

from app.errors import WorkspaceError
from .models import PagePlan
from .selection import select_indices


def rotate_pages(pages: PagePlan, indices: Iterable[int], degrees: int) -> PagePlan:
    if isinstance(degrees, bool) or not isinstance(degrees, int) or degrees % 90:
        raise WorkspaceError("invalid_rotation", "Rotation must be a multiple of 90 degrees.")
    selected = set(select_indices(len(pages), indices))
    return tuple(replace(page, rotation=(page.rotation + degrees) % 360) if i in selected else page
                 for i, page in enumerate(pages))
