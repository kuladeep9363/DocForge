from dataclasses import dataclass


@dataclass(frozen=True)
class PageInfo:
    index: int
    number: int
    width: float
    height: float
    rotation: int
    label: str | None
    thumbnail_reference: int
    selected: bool
    original_order: int


@dataclass(frozen=True)
class Bookmark:
    level: int
    title: str
    page_number: int | None


@dataclass(frozen=True)
class PdfInfo:
    page_count: int
    metadata: dict[str, str]
    pages: tuple[PageInfo, ...]
    bookmarks: tuple[Bookmark, ...]
