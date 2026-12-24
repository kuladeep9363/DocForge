from pathlib import Path

from app.errors import WorkspaceError


def validate_pdf_path(path: Path) -> None:
    if not path.is_file():
        raise WorkspaceError("invalid_document", "The PDF could not be found.")
    if path.stat().st_size == 0:
        raise WorkspaceError("empty_file", "This file is empty.")
    with path.open("rb") as stream:
        if b"%PDF-" not in stream.read(1024):
            raise WorkspaceError("unsupported_format", "Please choose a PDF document.")
