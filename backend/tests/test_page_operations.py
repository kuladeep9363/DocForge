import pymupdf
import pytest

from app.errors import WorkspaceError
from app.services.page_operations.deletion import delete_pages
from app.services.page_operations.duplication import duplicate_pages
from app.services.page_operations.extraction import extract_pages
from app.services.page_operations.models import create_plan
from app.services.page_operations.reorder import reorder_pages
from app.services.page_operations.reverse import reverse_pages, reverse_selection
from app.services.page_operations.rotation import rotate_pages
from app.services.page_operations.selection import parse_ranges, select_even, select_indices, select_odd, select_ranges
from app.services.pdf.export import append_plan, export_plan


def sources(pages):
    return [page.source_index for page in pages]


def test_selection():
    assert select_indices(5, [3, 1, 3]) == (3, 1)
    assert select_ranges(5, [(1, 3), (3, 5)]) == (0, 1, 2, 3, 4)
    assert parse_ranges(250, "31-48,112-140,201-225") == tuple(range(30, 48)) + tuple(range(111, 140)) + tuple(range(200, 225))
    assert select_odd(5) == (0, 2, 4)
    assert select_even(5) == (1, 3)
    for value in ("0", "4-2", "6", "1,,2", "abc"):
        with pytest.raises(WorkspaceError):
            parse_ranges(5, value)
    with pytest.raises(WorkspaceError):
        select_indices(5, [True])


def test_delete_extract_duplicate_and_reverse():
    pages = create_plan(4)
    assert sources(delete_pages(pages, [1, 3])) == [0, 2]
    assert sources(extract_pages(pages, [3, 1])) == [3, 1]
    copies = duplicate_pages(pages, [1, 3])
    assert sources(copies) == [0, 1, 1, 2, 3, 3]
    assert len({page.id for page in copies}) == 6
    assert sources(reverse_pages(pages)) == [3, 2, 1, 0]
    assert sources(reverse_selection(pages, [0, 2, 3])) == [3, 1, 2, 0]
    assert sources(pages) == [0, 1, 2, 3]


def test_rotation_and_reorder():
    pages = create_plan(4)
    rotated = rotate_pages(pages, [0, 2], -90)
    assert [page.rotation for page in rotated] == [270, 0, 270, 0]
    assert rotated[1] is pages[1]
    assert sources(reorder_pages(rotated, [2, 0, 3, 1])) == [2, 0, 3, 1]
    with pytest.raises(WorkspaceError):
        reorder_pages(pages, [0, 0, 2, 3])
    with pytest.raises(WorkspaceError):
        rotate_pages(pages, [1], 45)


def test_composed_plan_exports_without_mutating_source(tmp_path):
    output = tmp_path / "result.pdf"
    with pymupdf.open() as source:
        for number in range(3):
            page = source.new_page()
            page.insert_text((30, 40), f"Source {number}")
        source[1].set_rotation(90)
        pages = rotate_pages(create_plan(3), [1], 90)
        pages = duplicate_pages(pages, [1])
        pages = extract_pages(pages, [2, 0, 1])
        export_plan(source, pages, output)
        assert source.page_count == 3 and source[1].rotation == 90
    with pymupdf.open(output) as result:
        assert [page.get_text().strip() for page in result] == ["Source 1", "Source 0", "Source 1"]
        assert [page.rotation for page in result] == [180, 0, 180]


def test_append_plan_respects_existing_output_offset():
    with pymupdf.open() as source, pymupdf.open() as output:
        source.new_page().insert_text((30, 40), "Source")
        output.new_page().insert_text((30, 40), "Existing")
        append_plan(output, source, rotate_pages(create_plan(1), [0], 90))
        assert output.page_count == 2
        assert output[0].rotation == 0
        assert output[1].rotation == 90
        assert source[0].rotation == 0
