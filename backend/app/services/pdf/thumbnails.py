import pymupdf

from app.errors import WorkspaceError
from .pages import check_page_index


def render_thumbnail(document: pymupdf.Document, index: int, width: int = 160) -> bytes:
    """Render a single bounded PNG on demand."""
    check_page_index(document, index)
    if not 32 <= width <= 512:
        raise WorkspaceError("invalid_thumbnail_size", "Thumbnail width must be between 32 and 512 pixels.")
    page = document.load_page(index)
    rect = page.rect
    if rect.width <= 0 or rect.height <= 0:
        raise WorkspaceError("invalid_page_size", "This page has an invalid size.")
    scale = min(width / rect.width, 1024 / rect.height)
    return page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False).tobytes("png")
