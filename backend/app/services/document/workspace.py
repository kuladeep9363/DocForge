"""Interfaces for future document workflows. Processing is not implemented."""

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class DocumentSource:
    path: Path
    display_name: str
    media_type: str

