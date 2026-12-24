import re
from collections.abc import Iterable

from app.errors import WorkspaceError


def select_indices(count: int, indices: Iterable[int]) -> tuple[int, ...]:
    """Validate zero-based positions and remove duplicates, preserving input order."""
    result: dict[int, None] = {}
    for index in indices:
        if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < count:
            raise WorkspaceError("invalid_page", "A selected page is outside this document.")
        result[index] = None
    return tuple(result)


def select_ranges(count: int, ranges: Iterable[tuple[int, int]]) -> tuple[int, ...]:
    """Select inclusive, one-based ranges. Overlaps are included once."""
    def positions():
        for first, last in ranges:
            if (isinstance(first, bool) or isinstance(last, bool) or not isinstance(first, int)
                    or not isinstance(last, int) or not 1 <= first <= last <= count):
                raise WorkspaceError("invalid_range", "Page ranges must be within the document.")
            yield from range(first - 1, last)
    return select_indices(count, positions())


def parse_ranges(count: int, text: str) -> tuple[int, ...]:
    ranges = []
    for part in text.split(","):
        match = re.fullmatch(r"\s*(\d+)\s*(?:-\s*(\d+)\s*)?", part)
        if not match:
            raise WorkspaceError("invalid_range", "Enter page ranges such as 1-3,5.")
        first = int(match[1])
        ranges.append((first, int(match[2]) if match[2] else first))
    return select_ranges(count, ranges)


def select_odd(count: int) -> tuple[int, ...]:
    return tuple(range(0, count, 2))


def select_even(count: int) -> tuple[int, ...]:
    return tuple(range(1, count, 2))
