from pathlib import Path

from fastapi import UploadFile

from app.errors import WorkspaceError
from app.services.storage.temporary import workspace_file
from app.services.validation.files import CHUNK_BYTES, MAX_FILE_BYTES


def stage_upload(upload: UploadFile, directory: Path, extension: str) -> Path:
    path = workspace_file(directory, extension)
    size = 0
    try:
        upload.file.seek(0)
        with path.open("wb") as destination:
            while chunk := upload.file.read(CHUNK_BYTES):
                size += len(chunk)
                if size > MAX_FILE_BYTES:
                    raise WorkspaceError("file_too_large", "This file exceeds the 100 MB limit.", 413)
                destination.write(chunk)
        return path
    finally:
        upload.file.close()


def stage_pdf_upload(upload: UploadFile, directory: Path) -> Path:
    return stage_upload(upload, directory, "pdf")
