import pymupdf

from .models import Bookmark, PdfInfo
from .pages import list_pages


def read_pdf_info(document: pymupdf.Document) -> PdfInfo:
    metadata = {key: str(value) for key, value in (document.metadata or {}).items() if value}
    bookmarks = tuple(
        Bookmark(level=int(level), title=str(title), page_number=int(page) if page > 0 else None)
        for level, title, page in document.get_toc(simple=True)
    )
    return PdfInfo(document.page_count, metadata, list_pages(document), bookmarks)
