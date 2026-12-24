from contextlib import contextmanager
from pathlib import Path
from threading import RLock
from typing import Iterator

import pymupdf

from app.errors import WorkspaceError
from .validation import validate_pdf_path

# MuPDF operations must not overlap across threads in the same process.
_pdf_lock = RLock()


@contextmanager
def pdf_session() -> Iterator[None]:
    """Serialize MuPDF access across requests in this process."""
    with _pdf_lock:
        yield


@contextmanager
def open_pdf(path: Path) -> Iterator[pymupdf.Document]:
    """Open once per operation and close deterministically, including on failure."""
    validate_pdf_path(path)
    with _pdf_lock:
        try:
            document = pymupdf.open(path)
        except (RuntimeError, ValueError, OSError) as exc:
            raise WorkspaceError("invalid_document", "This PDF is damaged or could not be opened.") from exc
        try:
            if not document.is_pdf:
                raise WorkspaceError("unsupported_format", "Please choose a PDF document.")
            if document.needs_pass:
                raise WorkspaceError("encrypted_pdf", "This PDF requires a password and cannot be opened here.")
            if document.is_repaired:
                raise WorkspaceError("malformed_pdf", "This PDF has a damaged structure. Please use a valid copy.")
            if document.page_count < 1:
                raise WorkspaceError("empty_pdf", "This PDF has no pages.")
            try:
                yield document
            except (RuntimeError, ValueError) as exc:
                raise WorkspaceError("invalid_document", "This PDF could not be read or processed.") from exc
        finally:
            document.close()
