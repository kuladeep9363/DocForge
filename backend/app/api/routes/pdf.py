import json
from dataclasses import asdict
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import APIRouter, File, Form, Query, UploadFile
from fastapi.responses import FileResponse, Response

from app.errors import WorkspaceError
from app.services.pdf.export import export_pages
from app.services.pdf.loader import open_pdf
from app.services.pdf.metadata import read_pdf_info
from app.services.pdf.thumbnails import render_thumbnail
from app.services.storage.temporary import temporary_workspace, workspace_file
from app.services.storage.uploads import stage_pdf_upload

router = APIRouter(prefix="/pdf", tags=["PDF core"])


class TemporaryPdfResponse(FileResponse):
    def __init__(self, path: Path, directory: TemporaryDirectory):
        super().__init__(path, media_type="application/pdf", filename="selected-pages.pdf",
                         headers={"Cache-Control": "no-store"})
        self.directory = directory

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            self.directory.cleanup()


@router.post("/inspect")
def inspect_pdf(file: UploadFile = File(...)) -> dict:
    with temporary_workspace() as directory:
        with open_pdf(stage_pdf_upload(file, directory)) as document:
            return asdict(read_pdf_info(document))


@router.post("/thumbnail/{page_index}")
def thumbnail_pdf(page_index: int, file: UploadFile = File(...), width: int = Query(160, ge=32, le=512)) -> Response:
    with temporary_workspace() as directory:
        with open_pdf(stage_pdf_upload(file, directory)) as document:
            image = render_thumbnail(document, page_index, width)
    return Response(content=image, media_type="image/png", headers={"Cache-Control": "no-store"})


@router.post("/export")
def export_pdf(file: UploadFile = File(...), indices: str = Form(...)) -> FileResponse:
    try:
        pages = json.loads(indices)
    except (ValueError, TypeError) as exc:
        file.file.close()
        raise WorkspaceError("invalid_page", "Provide a JSON list of zero-based page indices.") from exc
    if not isinstance(pages, list) or len(pages) > 10000:
        file.file.close()
        raise WorkspaceError("invalid_page", "Provide a list of at most 10,000 page indices.")
    directory = TemporaryDirectory(prefix="docforge-")
    try:
        root = Path(directory.name)
        destination = workspace_file(root, "pdf")
        with open_pdf(stage_pdf_upload(file, root)) as document:
            export_pages(document, pages, destination)
        return TemporaryPdfResponse(destination, directory)
    except BaseException:
        directory.cleanup()
        raise
