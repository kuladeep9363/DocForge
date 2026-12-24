from dataclasses import dataclass
from pathlib import PurePosixPath
from typing import BinaryIO
from zipfile import BadZipFile, ZipFile

from app.errors import WorkspaceError
from app.services.storage.temporary import display_filename

MAX_FILE_BYTES = 100 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024
MEDIA_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}


@dataclass(frozen=True)
class FileInfo:
    filename: str
    extension: str
    size: int
    media_type: str
    status: str = "validated"


def _matches_format(stream: BinaryIO, extension: str) -> bool:
    stream.seek(0)
    header = stream.read(1024)
    stream.seek(0)
    if extension == "pdf":
        return b"%PDF-" in header
    if extension in ("jpg", "jpeg"):
        return header.startswith(b"\xff\xd8\xff")
    if extension == "png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if extension == "webp":
        return header[:4] == b"RIFF" and header[8:12] == b"WEBP"
    if extension in ("docx", "pptx"):
        try:
            with ZipFile(stream) as archive:
                expected = "word/document.xml" if extension == "docx" else "ppt/presentation.xml"
                return expected in archive.namelist()
        except (BadZipFile, OSError, ValueError):
            return False
        finally:
            stream.seek(0)
    return False


def validate_file(stream: BinaryIO, filename: str, max_bytes: int = MAX_FILE_BYTES) -> FileInfo:
    name = display_filename(filename)
    extension = PurePosixPath(name).suffix.lower().lstrip(".")
    if extension not in MEDIA_TYPES:
        raise WorkspaceError("unsupported_format", "This file format is not supported.")
    stream.seek(0)
    size = 0
    while chunk := stream.read(CHUNK_BYTES):
        size += len(chunk)
        if size > max_bytes:
            raise WorkspaceError("file_too_large", "This file exceeds the 100 MB limit.", 413)
    if size == 0:
        raise WorkspaceError("empty_file", "This file is empty.")
    if not _matches_format(stream, extension):
        raise WorkspaceError("invalid_document", "The file does not match its format or is damaged.")
    stream.seek(0)
    return FileInfo(name, extension, size, MEDIA_TYPES[extension])

