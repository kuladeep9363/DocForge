from pathlib import Path
from collections.abc import Sequence

import pymupdf

from app.errors import WorkspaceError
from .pages import check_page_index
from app.services.page_operations.models import PagePlan, PageRef, create_plan


def export_pages(document: pymupdf.Document, indices: Sequence[int], destination: Path) -> None:
    """Export pages in the supplied order. Repeated indices are supported."""
    for index in indices:
        check_page_index(document, index)
    export_plan(document, tuple(PageRef(str(i), index) for i, index in enumerate(indices)), destination)


def export_plan(document: pymupdf.Document, pages: PagePlan, destination: Path) -> None:
    """Materialize a page plan without changing the open source document."""
    with pymupdf.open() as output:
        append_plan(output, document, pages)
        output.save(destination, garbage=3, deflate=True)


def append_document(output: pymupdf.Document, document: pymupdf.Document) -> None:
    """Append a whole document through the shared page-plan exporter."""
    append_plan(output, document, create_plan(document.page_count))


def append_plan(output: pymupdf.Document, document: pymupdf.Document, pages: PagePlan) -> None:
    """Append a plan to an existing output, preserving geometry and rotation."""
    if not pages:
        raise WorkspaceError("no_pages", "Select at least one page.")
    for page in pages:
        check_page_index(document, page.source_index)
        if isinstance(page.rotation, bool) or not isinstance(page.rotation, int) or page.rotation % 90:
            raise WorkspaceError("invalid_rotation", "Rotation must be a multiple of 90 degrees.")
    ranges: list[tuple[int, int]] = []
    for page in pages:
        index = page.source_index
        if ranges and index == ranges[-1][1] + 1:
            ranges[-1] = (ranges[-1][0], index)
        else:
            ranges.append((index, index))
    offset = output.page_count
    for position, (first, last) in enumerate(ranges):
        output.insert_pdf(document, from_page=first, to_page=last, final=int(position == len(ranges) - 1))
    for position, page in enumerate(pages):
        if page.rotation % 360:
            target = output.load_page(offset + position)
            target.set_rotation((target.rotation + page.rotation) % 360)
