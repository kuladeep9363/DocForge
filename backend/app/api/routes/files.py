from dataclasses import asdict

from fastapi import APIRouter, File, Form, UploadFile

from app.services.validation.files import validate_file
from app.services.pdf.loader import open_pdf
from app.services.storage.temporary import temporary_workspace
from app.services.storage.uploads import stage_pdf_upload

router = APIRouter(prefix="/files", tags=["files"])


@router.post("/validate")
def validate_uploaded_file(file: UploadFile = File(...), pdf_details: bool = Form(False)) -> dict:
    try:
        # Direct calls outside FastAPI receive the Form descriptor as the default.
        info = validate_file(file.file, file.filename or "document")
        result = asdict(info)
        if pdf_details is True:
            if info.extension != "pdf":
                from app.errors import WorkspaceError
                raise WorkspaceError("unsupported_format", "Please choose a PDF document.")
            with temporary_workspace() as directory:
                with open_pdf(stage_pdf_upload(file, directory)) as document:
                    result["page_count"] = document.page_count
        return result
    finally:
        file.file.close()

