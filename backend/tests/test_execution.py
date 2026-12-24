import json
import struct
from io import BytesIO

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.main import app


def make_pdf(label, count=1, rotation=0, encrypted=False):
    with pymupdf.open() as doc:
        for index in range(count):
            page = doc.new_page(width=300 + index * 10, height=400)
            page.insert_text((30, 40), f"{label} {index + 1}")
            page.set_rotation(rotation)
        doc.set_metadata({"title": label, "author": "DocForge test"})
        doc.set_toc([[1, f"{label} start", 1]])
        if encrypted:
            return doc.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="example", owner_pw="example-owner")
        return doc.tobytes()


def execute(documents, name="combined.pdf"):
    return TestClient(app).post("/execute/merge-pdf",
        files=[("files", (f"{label}.pdf", data, "application/pdf")) for label, data in documents],
        data={"options": json.dumps({"output_name": name})})


def events(response):
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/vnd.docforge.execution"
    data = response.content
    messages = []
    offset = 0
    while offset < len(data):
        kind, length = struct.unpack_from("!BI", data, offset)
        offset += 5
        payload = data[offset:offset + length]
        assert len(payload) == length
        offset += length
        messages.append(json.loads(payload) if kind == 0 else {"type": "chunk", "data": payload})
    return messages


def result_pdf(response):
    messages = events(response)
    assert messages[-1]["type"] == "complete", messages[-1]
    result = next(event for event in messages if event["type"] == "result")
    content = b"".join(event["data"] for event in messages if event["type"] == "chunk")
    assert len(content) == result["size"]
    return result, pymupdf.open(stream=BytesIO(content), filetype="pdf")


def test_two_document_merge_preserves_order_geometry_and_metadata():
    response = execute([("Alpha", make_pdf("Alpha", 2, 90)), ("Beta", make_pdf("Beta"))])
    result, output = result_pdf(response)
    with output:
        assert [page.get_text().strip() for page in output] == ["Alpha 1", "Alpha 2", "Beta 1"]
        assert [page.rotation for page in output] == [90, 90, 0]
        assert [page.cropbox.width for page in output] == [300, 310, 300]
        assert output.metadata["title"] == "Alpha"
        assert output.metadata["author"] == "DocForge test"
        assert [entry[2] for entry in output.get_toc()] == [1, 3]
    assert result["filename"] == "combined.pdf"
    assert result["summary"] == {"pages": 3, "files": 2}


def test_multiple_documents_follow_submitted_order():
    response = execute([(name, make_pdf(name)) for name in ["C", "A", "B"]], "../ordered")
    result, output = result_pdf(response)
    with output:
        assert [page.get_text().strip() for page in output] == ["C 1", "A 1", "B 1"]
    assert result["filename"] == "ordered.pdf"


@pytest.mark.parametrize(("data", "code"), [
    (lambda: make_pdf("Protected", encrypted=True), "encrypted_pdf"),
    (lambda: b"%PDF-1.7\ncorrupted document", "invalid_document"),
])
def test_invalid_pdf_does_not_produce_a_result(data, code):
    messages = events(execute([("Good", make_pdf("Good")), ("Bad", data())]))
    assert messages[-1]["type"] == "error"
    assert messages[-1]["code"] in {code, "malformed_pdf"}
    assert "Bad.pdf" in messages[-1]["message"]
    assert not any(event["type"] == "result" for event in messages)


def test_execution_validates_options_and_file_count():
    assert execute([("Only", make_pdf("Only"))]).status_code == 400
    response = TestClient(app).post("/execute/unknown",
        files=[("files", ("a.pdf", make_pdf("A"), "application/pdf"))])
    assert response.status_code == 404


def test_pdf_validation_returns_page_count():
    response = TestClient(app).post("/files/validate",
        files={"file": ("notes.pdf", make_pdf("Notes", 3), "application/pdf")},
        data={"pdf_details": "true"})
    assert response.status_code == 200
    assert response.json()["page_count"] == 3
