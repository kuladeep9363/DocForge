from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Iterator
from uuid import uuid4


def display_filename(filename: str) -> str:
    """Return a short display name without directory components."""
    name = filename.replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(character for character in name if character.isprintable()).strip()
    return name[:180] or "document"


@contextmanager
def temporary_workspace() -> Iterator[Path]:
    """Remove the workspace and its contents when the context exits."""
    with TemporaryDirectory(prefix="docforge-") as directory:
        yield Path(directory)


def workspace_file(directory: Path, extension: str) -> Path:
    """Allocate a generated filename inside a temporary workspace."""
    extension = extension.lower().lstrip(".")
    if not extension.isalnum() or len(extension) > 12:
        raise ValueError("Invalid file extension")
    return directory / f"{uuid4().hex}.{extension}"

