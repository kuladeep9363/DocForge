import json
import struct
from io import BytesIO
from zipfile import ZipFile

import pymupdf
import pytest
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app


def source_pdf():
    with pymupdf.open() as document:
        for index in range(4):
            page = document.new_page(width=300 + 10 * index, height=400)
            page.insert_text((30, 40), f"Page {index + 1}")
        document[1].set_rotation(90)
        return document.tobytes()


def run(tool, options, source=None):
    response = TestClient(app).post(f"/execute/{tool}",
        files={"files": ("source.pdf", source if source is not None else source_pdf(), "application/pdf")},
        data={"options": json.dumps(options)})
    assert response.status_code == 200
    data, offset, events, chunks = response.content, 0, [], []
    while offset < len(data):
        kind, size = struct.unpack_from("!BI", data, offset)
        offset += 5
        payload = data[offset:offset + size]
        offset += size
        if kind == 0:
            events.append(json.loads(payload))
        else:
            chunks.append(payload)
    return events, b"".join(chunks)


@pytest.mark.parametrize(("tool", "options", "expected", "rotations"), [
    ("delete-pages", {"indices": [1]}, [1, 3, 4], [0, 0, 0]),
    ("extract-pages", {"indices": [3, 1]}, [2, 4], [90, 0]),
    ("rotate-pages", {"indices": [0, 1], "degrees": -90}, [1, 2, 3, 4], [270, 0, 0, 0]),
    ("duplicate-pages", {"indices": [1]}, [1, 2, 2, 3, 4], [0, 90, 90, 0, 0]),
    ("reorder-pages", {"order": [3, 1, 0, 2]}, [4, 2, 1, 3], [0, 90, 0, 0]),
])
def test_page_tools(tool, options, expected, rotations):
    events, content = run(tool, options)
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert [page.get_text().strip() for page in result] == [f"Page {n}" for n in expected]
        assert [page.rotation for page in result] == rotations


def test_insert_blank():
    events, content = run("insert-blank", {"after": 2, "count": 2})
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert result.page_count == 6
        assert result[2].get_text() == result[3].get_text() == ""
        assert result[4].get_text().strip() == "Page 3"


def test_smart_extractor():
    events, content = run("smart-extractor", {"ranges": "3-4,1,3"})
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert [page.get_text().strip() for page in result] == ["Page 3", "Page 4", "Page 1"]


@pytest.mark.parametrize(("tool", "options", "expected"), [
    ("header-footer", {"text": "Course notes", "footer": "Unit 1"}, "Course notes"),
    ("page-numbers", {"start": 7}, "7"),
    ("watermark", {"text": "DRAFT"}, "DRAFT"),
])
def test_text_tools(tool, options, expected):
    events, content = run(tool, options)
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert result.page_count == 4
        assert expected in result[0].get_text()
        assert result[1].rotation == 90


def test_metadata_view():
    events, content = run("metadata", {})
    assert events[-1]["type"] == "complete"
    assert json.loads(content)["pages"] == 4
    assert next(event for event in events if event["type"] == "result")["summary"]["metadata"]["pages"] == 4


@pytest.mark.parametrize("level", ["fast", "balanced", "compact"])
def test_compression(level):
    events, content = run("compress-pdf", {"level": level})
    assert events[-1]["type"] == "complete"
    assert len(content) <= len(source_pdf())
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert result.page_count == 4
        assert result[1].rotation == 90


def test_review_and_clean():
    with pymupdf.open() as document:
        document.new_page()
        for _ in range(2):
            page = document.new_page()
            page.insert_text((50, 50), "Repeated slide")
            page.insert_text((50, 780), "12")
        source = document.tobytes()
    events, content = run("remove-blank", {"analyze": True}, source)
    assert events[-1]["type"] == "complete"
    assert json.loads(content)["indices"] == [0]
    for tool in ("detect-duplicates", "lecture-cleaner"):
        events, content = run(tool, {"analyze": True}, source)
        assert events[-1]["type"] == "complete"
        assert json.loads(content)["indices"] == [1]
        events, content = run(tool, {"indices": [1]}, source)
        assert events[-1]["type"] == "complete"
        with pymupdf.open(stream=content, filetype="pdf") as result:
            assert result.page_count == 2


@pytest.mark.parametrize("format_name", ["png", "jpg"])
def test_pdf_page_images(format_name):
    events, content = run("pdf-images", {"format": format_name})
    assert events[-1]["type"] == "complete"
    with ZipFile(BytesIO(content)) as archive:
        assert len(archive.namelist()) == 4
        with Image.open(BytesIO(archive.read(f"page-001.{format_name}"))) as image:
            assert image.width > 0


def test_images_pdf_and_extract():
    image = BytesIO()
    Image.new("RGB", (80, 40), "red").save(image, format="PNG")
    response = TestClient(app).post("/execute/pdf-images",
        files=[("files", ("image.png", image.getvalue(), "image/png"))], data={"options": '{"direction":"images-to-pdf"}'})
    assert response.status_code == 200
    data = response.content
    offset, chunks = 0, []
    while offset < len(data):
        kind, size = struct.unpack_from("!BI", data, offset)
        offset += 5
        if kind == 1:
            chunks.append(data[offset:offset + size])
        offset += size
    with pymupdf.open(stream=b"".join(chunks), filetype="pdf") as document:
        assert document.page_count == 1
        pdf = document.tobytes()
    events, content = run("extract-images", {}, pdf)
    assert events[-1]["type"] == "complete"
    with ZipFile(BytesIO(content)) as archive:
        assert len(archive.namelist()) == 1


def test_flatten_annotations():
    with pymupdf.open() as document:
        page = document.new_page()
        page.add_text_annot((40, 40), "Note")
        source = document.tobytes()
    events, content = run("flatten-pdf", {}, source)
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert list(result[0].annots() or []) == []


@pytest.mark.parametrize("options,expected", [
    ({"mode": "every", "size": 2}, [["Page 1", "Page 2"], ["Page 3", "Page 4"]]),
    ({"mode": "ranges", "ranges": "1,3;2-4"}, [["Page 1", "Page 3"], ["Page 2", "Page 3", "Page 4"]]),
])
def test_split_zip(options, expected):
    events, content = run("split-pdf", options)
    assert events[-1]["type"] == "complete"
    with ZipFile(BytesIO(content)) as archive:
        assert len(archive.namelist()) == len(expected)
        for name, texts in zip(archive.namelist(), expected):
            with pymupdf.open(stream=archive.read(name), filetype="pdf") as result:
                assert [page.get_text().strip() for page in result] == texts


@pytest.mark.parametrize(("tool", "options"), [
    ("split-pdf", {"mode": "ranges", "ranges": "1-9"}),
    ("split-pdf", {"mode": "every", "size": 0}),
    ("delete-pages", {"indices": [0, 1, 2, 3]}),
    ("extract-pages", {"indices": []}),
    ("rotate-pages", {"indices": [0], "degrees": 45}),
    ("reorder-pages", {"order": [0, 0, 1, 2]}),
    ("insert-blank", {"after": 8, "count": 1}),
])
def test_invalid_options_return_friendly_errors(tool, options):
    events, content = run(tool, options)
    assert events[-1]["type"] == "error"
    assert not content


@pytest.mark.parametrize(("tool", "options", "expected"), [
    ("reverse-pages", {}, [4, 3, 2, 1]),
    ("odd-pages", {}, [1, 3]),
    ("even-pages", {}, [2, 4]),
    ("pdf-editor", {"pages": [{"sourceIndex": 2, "rotation": 90},
                               {"sourceIndex": 0, "rotation": 0},
                               {"sourceIndex": 2, "rotation": 0}]}, [3, 1, 3]),
])
def test_automatic_and_editor_tools(tool, options, expected):
    events, content = run(tool, options)
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=content, filetype="pdf") as result:
        assert [page.get_text().strip() for page in result] == [f"Page {n}" for n in expected]
        if tool == "pdf-editor":
            assert result[0].rotation == 90


def test_editor_rejects_invalid_page():
    events, content = run("pdf-editor", {"pages": [{"sourceIndex": 100}]})
    assert events[-1]["type"] == "error" and not content
