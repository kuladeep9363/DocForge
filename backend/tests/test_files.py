from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.datastructures import UploadFile

from app.api.routes.files import validate_uploaded_file
from app.errors import WorkspaceError
from app.main import app
from app.services.storage.temporary import display_filename, temporary_workspace, workspace_file
from app.services.validation.files import validate_file


def test_validation_returns_file_information() -> None:
    response = TestClient(app).post(
        "/files/validate", files={"file": ("notes.pdf", b"%PDF-1.7\nexample", "application/pdf")}
    )
    assert response.status_code == 200
    assert response.json()["filename"] == "notes.pdf"
    assert response.json()["media_type"] == "application/pdf"
    assert response.json()["size"] == 16


@pytest.mark.parametrize(
    ("name", "content", "code"),
    [
        ("notes.txt", b"text", "unsupported_format"),
        ("notes.pdf", b"", "empty_file"),
        ("notes.pdf", b"not a PDF", "invalid_document"),
    ],
)
def test_invalid_files(name: str, content: bytes, code: str) -> None:
    with pytest.raises(WorkspaceError) as error:
        validate_file(BytesIO(content), name)
    assert error.value.code == code


def test_size_limit() -> None:
    with pytest.raises(WorkspaceError) as error:
        validate_file(BytesIO(b"%PDF-12345"), "notes.pdf", max_bytes=5)
    assert error.value.code == "file_too_large"


def test_upload_closed_on_failure() -> None:
    stream = BytesIO(b"invalid")
    upload = UploadFile(stream, filename="notes.pdf")
    with pytest.raises(WorkspaceError):
        validate_uploaded_file(upload)
    assert stream.closed


def test_upload_closed_on_success() -> None:
    stream = BytesIO(b"%PDF-1.7\nexample")
    upload = UploadFile(stream, filename="notes.pdf")
    assert validate_uploaded_file(upload)["status"] == "validated"
    assert stream.closed


def test_sample_pdf_is_accepted() -> None:
    fixture = Path(__file__).parent / "fixtures" / "two-pages.pdf"
    with fixture.open("rb") as stream:
        response = TestClient(app).post("/files/validate", files={"file": (fixture.name, stream, "application/pdf")})
    assert response.status_code == 200
    assert response.json()["size"] == fixture.stat().st_size


def test_temporary_workspace_cleanup_on_failure() -> None:
    with pytest.raises(RuntimeError):
        with temporary_workspace() as directory:
            path = workspace_file(directory, "pdf")
            path.write_bytes(b"temporary")
            raise RuntimeError("test")
    assert not directory.exists()


def test_display_name_has_no_directory_components() -> None:
    assert display_filename("C:\\folder\\notes.pdf") == "notes.pdf"
    assert display_filename("../../notes.pdf") == "notes.pdf"
