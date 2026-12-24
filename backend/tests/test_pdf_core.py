from io import BytesIO
import json

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.errors import WorkspaceError
from app.main import app
from app.services.pdf.export import export_pages
from app.services.pdf.loader import open_pdf
from app.services.pdf.metadata import read_pdf_info
from app.services.pdf.thumbnails import render_thumbnail


@pytest.fixture
def sample_pdf(tmp_path):
    path = tmp_path / "sample.pdf"
    with pymupdf.open() as document:
        for number in range(3):
            page = document.new_page(width=300, height=400)
            page.insert_text((30, 40), f"Page content {number + 1}")
        document[1].set_rotation(90)
        document.set_metadata({"title": "Lecture notes", "author": "Student"})
        document.set_toc([[1, "Introduction", 1], [1, "Next", 2]])
        document.set_page_labels([{"startpage": 0, "style": "r", "firstpagenum": 1}])
        document.save(path)
    return path


def test_metadata_and_page_model(sample_pdf):
    with open_pdf(sample_pdf) as document:
        info = read_pdf_info(document)
    assert info.page_count == 3
    assert info.metadata["title"] == "Lecture notes"
    assert info.bookmarks[1].page_number == 2
    page = info.pages[1]
    assert (page.index, page.number, page.original_order) == (1, 2, 1)
    assert (page.width, page.height, page.rotation) == (300, 400, 90)
    assert page.label == "ii"
    assert page.thumbnail_reference == 1 and not page.selected


def test_thumbnail_and_bounds(sample_pdf):
    with open_pdf(sample_pdf) as document:
        image = render_thumbnail(document, 1, 120)
        pixmap = pymupdf.Pixmap(image)
        assert image.startswith(b"\x89PNG")
        assert pixmap.width == 120
        with pytest.raises(WorkspaceError, match="outside"):
            render_thumbnail(document, 3)
        with pytest.raises(WorkspaceError):
            render_thumbnail(document, 0, 10000)


def test_export_preserves_requested_order_and_repeats(sample_pdf, tmp_path):
    output = tmp_path / "selected.pdf"
    with open_pdf(sample_pdf) as document:
        export_pages(document, [2, 0, 2], output)
    with pymupdf.open(output) as result:
        assert [page.get_text().strip() for page in result] == [
            "Page content 3", "Page content 1", "Page content 3"
        ]


@pytest.mark.parametrize(("content", "code"), [
    (b"", "empty_file"),
    (b"not a pdf", "unsupported_format"),
    (b"%PDF-1.7\ninvalid content", "invalid_document"),
])
def test_invalid_documents(tmp_path, content, code):
    path = tmp_path / "bad.pdf"
    path.write_bytes(content)
    with pytest.raises(WorkspaceError) as error:
        with open_pdf(path):
            pass
    assert error.value.code in {code, "malformed_pdf"}


def test_password_required_pdf_is_reported(tmp_path):
    path = tmp_path / "protected.pdf"
    with pymupdf.open() as document:
        document.new_page()
        document.save(path, encryption=pymupdf.PDF_ENCRYPT_AES_256,
                      user_pw="example", owner_pw="example-owner")
    with pytest.raises(WorkspaceError) as error:
        with open_pdf(path):
            pass
    assert error.value.code == "encrypted_pdf"


def test_zero_page_pdf_is_reported(tmp_path):
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [] /Count 0 >>"]
    content = b"%PDF-1.7\n"
    offsets = [0]
    for number, obj in enumerate(objects, 1):
        offsets.append(len(content))
        content += f"{number} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(content)
    content += b"xref\n0 3\n0000000000 65535 f \n"
    content += b"".join(f"{offset:010} 00000 n \n".encode() for offset in offsets[1:])
    content += f"trailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    path = tmp_path / "empty.pdf"
    path.write_bytes(content)
    with pytest.raises(WorkspaceError) as error:
        with open_pdf(path):
            pass
    assert error.value.code == "empty_pdf"


def test_invalid_export_indices_do_not_write(sample_pdf, tmp_path):
    output = tmp_path / "selected.pdf"
    with open_pdf(sample_pdf) as document:
        for indices in ([], [-1], [3], [True], ["0"]):
            with pytest.raises(WorkspaceError):
                export_pages(document, indices, output)
    assert not output.exists()


def test_core_endpoints(sample_pdf):
    client = TestClient(app)
    def upload():
        return {"file": ("sample.pdf", sample_pdf.read_bytes(), "application/pdf")}
    response = client.post("/pdf/inspect", files=upload())
    assert response.status_code == 200
    assert response.json()["pages"][1]["rotation"] == 90
    response = client.post("/pdf/thumbnail/0?width=100", files=upload())
    assert response.status_code == 200 and response.content.startswith(b"\x89PNG")
    response = client.post("/pdf/export", files=upload(), data={"indices": json.dumps([1, 0])})
    assert response.status_code == 200
    with pymupdf.open(stream=BytesIO(response.content), filetype="pdf") as result:
        assert result.page_count == 2
        assert "Page content 2" in result[0].get_text()
