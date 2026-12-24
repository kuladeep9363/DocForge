import io
import json
import struct
from pathlib import Path
from zipfile import ZipFile

import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.services.execution.registry import OPERATIONS


def pdf_bytes(with_image=False):
    with pymupdf.open() as doc:
        page = doc.new_page()
        page.insert_text((40, 40), "Example")
        if with_image:
            page.insert_image(pymupdf.Rect(40, 60, 140, 160), stream=image_bytes())
        return doc.tobytes()


def image_bytes(size=(100, 80), color="red"):
    out = io.BytesIO()
    Image.new("RGB", size, color).save(out, "PNG")
    return out.getvalue()


def execute(tool, files, options=None):
    response = TestClient(app).post(f"/execute/{tool}",
        files=[("files", (name, data, "application/octet-stream")) for name, data in files],
        data={"options": json.dumps(options or {})})
    assert response.status_code == 200, response.text
    raw, pos, events, chunks = response.content, 0, [], []
    while pos < len(raw):
        kind, size = struct.unpack_from("!BI", raw, pos)
        pos += 5
        payload = raw[pos:pos + size]
        pos += size
        (events if kind == 0 else chunks).append(json.loads(payload) if kind == 0 else payload)
    return events, b"".join(chunks)


@pytest.mark.parametrize("tool,options", [("resize-images", {"width": 50, "height": 50}),
                                           ("compress-images", {"quality": 75})])
def test_image_batch(tool, options):
    events, data = execute(tool, [("a.png", image_bytes()), ("b.png", image_bytes())], options)
    assert events[-1]["type"] == "complete"
    with ZipFile(io.BytesIO(data)) as archive:
        assert len(archive.namelist()) == 2
        with Image.open(io.BytesIO(archive.read(archive.namelist()[0]))) as image:
            if tool == "resize-images":
                assert image.size == (50, 40)


def test_replace_embedded_image():
    source = pdf_bytes(True)
    events, data = execute("replace-images", [("source.pdf", source)], {"analyze": True})
    assert events[-1]["type"] == "complete"
    xref = json.loads(data)["images"][0]["xref"]
    events, data = execute("replace-images", [("source.pdf", source), ("new.png", image_bytes(color="blue"))], {"xref": xref})
    assert events[-1]["type"] == "complete", events
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        assert doc.page_count == 1
        assert doc[0].get_images()


def test_batch_partial_failure():
    events, data = execute("batch", [("good.pdf", pdf_bytes()), ("broken.pdf", b"%PDF-broken")],
                           {"tool": "reverse-pages"})
    assert events[-1]["type"] == "complete"
    with ZipFile(io.BytesIO(data)) as archive:
        summary = json.loads(archive.read("summary.json"))
        assert [item["status"] for item in summary] == ["completed", "failed"]
        assert len(archive.namelist()) == 2


@pytest.mark.parametrize("tool", ["merge-pdf", "semester-merger", "assignment-binder"])
def test_existing_ordered_workflows(tool):
    events, data = execute(tool, [("first.pdf", pdf_bytes()), ("second.pdf", pdf_bytes())])
    assert events[-1]["type"] == "complete"
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        assert doc.page_count == 2


def test_executable_frontend_tools_have_backend_operations():
    import re
    registry = Path(__file__).resolve().parents[2] / "frontend/src/lib/tools.ts"
    lines = registry.read_text(encoding="utf-8").splitlines()
    ids = {match.group(1) for line in lines if "executable: true" in line
           if (match := re.search(r'\bid: "([^"]+)"', line))}
    assert ids == set(OPERATIONS)
