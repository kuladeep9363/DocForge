import pymupdf
import pytest

from app.services.execution.registry import OPERATIONS
from test_transform_tools import execute, image_bytes


def sample_pdf():
    with pymupdf.open() as document:
        for number in range(3):
            page = document.new_page()
            page.insert_text((50, 60), f"Page {number + 1}")
            if number == 0:
                page.insert_image(pymupdf.Rect(50, 90, 150, 170), stream=image_bytes())
        return document.tobytes()


CASES = {
    "merge-pdf": {"multiple": True},
    "semester-merger": {"multiple": True},
    "assignment-binder": {"multiple": True},
    "split-pdf": {"options": {"mode": "every", "size": 2}},
    "delete-pages": {"options": {"indices": [0]}},
    "extract-pages": {"options": {"indices": [0, 2]}},
    "rotate-pages": {"options": {"indices": [0], "degrees": 90}},
    "reorder-pages": {"options": {"order": [2, 1, 0]}},
    "duplicate-pages": {"options": {"indices": [0]}},
    "insert-blank": {"options": {"after": 1, "count": 1}},
    "pdf-editor": {"options": {"pages": [{"sourceIndex": 0, "rotation": 90}]}},
    "reverse-pages": {}, "odd-pages": {}, "even-pages": {},
    "smart-extractor": {"options": {"ranges": "1,3"}},
    "compress-pdf": {}, "flatten-pdf": {}, "metadata": {},
    "watermark": {"options": {"text": "DRAFT"}},
    "header-footer": {"options": {"text": "Notes"}},
    "page-numbers": {"options": {"start": 1}},
    "remove-blank": {"options": {"analyze": True}},
    "detect-duplicates": {"options": {"analyze": True}},
    "lecture-cleaner": {"options": {"analyze": True}},
    "pdf-images": {}, "extract-images": {},
    "resize-images": {"image": True, "options": {"width": 50, "height": 50}},
    "compress-images": {"image": True},
    "replace-images": {"replace": True},
    "batch": {"options": {"tool": "reverse-pages"}},
    "pdf-word": {}, "pdf-powerpoint": {},
}


def test_smoke_cases_cover_registered_tools():
    assert set(CASES) == set(OPERATIONS)


@pytest.mark.parametrize(("tool", "case"), CASES.items())
def test_tool_returns_a_result(tool, case):
    pdf = sample_pdf()
    files = [("sample.pdf", pdf)]
    options = dict(case.get("options", {}))
    if case.get("multiple"):
        files.append(("second.pdf", pdf))
    if case.get("image"):
        files = [("sample.png", image_bytes())]
    if case.get("replace"):
        with pymupdf.open(stream=pdf, filetype="pdf") as document:
            options["xref"] = document[0].get_images()[0][0]
        files.append(("replacement.png", image_bytes(color="blue")))
    events, data = execute(tool, files, options)
    assert events[-1]["type"] == "complete", events
    assert data
