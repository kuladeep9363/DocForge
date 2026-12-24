import io
from pathlib import Path
from zipfile import ZipFile

import pymupdf
import pytest
from docx import Document
from pptx import Presentation

from app.services.operations import conversion
from test_transform_tools import execute, pdf_bytes


@pytest.mark.parametrize(("tool", "extension", "member"), [
    ("pdf-word", "docx", "word/document.xml"),
    ("pdf-powerpoint", "pptx", "ppt/presentation.xml"),
])
def test_pdf_to_office(tool, extension, member):
    events, data = execute(tool, [("source.pdf", pdf_bytes())])
    assert events[-1]["type"] == "complete", events
    with ZipFile(io.BytesIO(data)) as archive:
        assert member in archive.namelist()
    if extension == "docx":
        assert "Example" in " ".join(p.text for p in Document(io.BytesIO(data)).paragraphs)
    else:
        slides = Presentation(io.BytesIO(data))
        assert len(slides.slides) == 1
        assert len(slides.slides[0].shapes) == 1


@pytest.mark.parametrize(("tool", "extension"), [("pdf-word", "docx"), ("pdf-powerpoint", "pptx")])
def test_office_to_pdf_uses_selected_direction(tool, extension, monkeypatch):
    source = io.BytesIO()
    if extension == "docx":
        document = Document()
        document.add_paragraph("Example")
    else:
        document = Presentation()
        document.slides.add_slide(document.slide_layouts[6])
    document.save(source)

    class Worker:
        returncode = 0

        def __init__(self, command, **kwargs):
            Path(command[-1]).write_bytes(pdf_bytes())

        def poll(self):
            return 0

    monkeypatch.setattr(conversion.subprocess, "Popen", Worker)
    events, data = execute(tool, [(f"source.{extension}", source.getvalue())], {"direction": "office-to-pdf"})
    assert events[-1]["type"] == "complete", events
    with pymupdf.open(stream=data, filetype="pdf") as result:
        assert result.page_count == 1
