import pymupdf

from app.errors import WorkspaceError
from .models import PageInfo


def check_page_index(document: pymupdf.Document, index: int) -> None:
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < document.page_count:
        raise WorkspaceError("invalid_page", "A selected page is outside this PDF.")


def page_info(document: pymupdf.Document, index: int) -> PageInfo:
    check_page_index(document, index)
    page = document.load_page(index)
    return PageInfo(index=index, number=index + 1, width=page.cropbox.width,
                    height=page.cropbox.height, rotation=page.rotation,
                    label=page.get_label() or None, thumbnail_reference=index,
                    selected=False, original_order=index)


def list_pages(document: pymupdf.Document) -> tuple[PageInfo, ...]:
    return tuple(page_info(document, index) for index in range(document.page_count))
