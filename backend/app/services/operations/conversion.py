import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from app.errors import WorkspaceError
from app.services import conversion_worker
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf


def convert_office(context: ExecutionContext, kind: str) -> OperationResult:
    direction = context.options.get("direction", "pdf-to-office")
    if direction not in ("pdf-to-office", "office-to-pdf"):
        raise WorkspaceError("invalid_options", "Choose a conversion direction.")
    source = context.files[0].path
    if direction == "pdf-to-office":
        with open_pdf(source) as document:
            pages = document.page_count
            if pages > 300:
                raise WorkspaceError("conversion_limit", "Convert up to 300 PDF pages at a time.")
    else:
        pages = 0
    extension = kind if direction == "pdf-to-office" else "pdf"
    with TemporaryDirectory(prefix="convert-", dir=context.output_path.parent) as temporary:
        root = Path(temporary)
        output = root / f"converted.{extension}"
        context.report(15, "Converting document")
        if os.environ.get("VERCEL"):
            # The function bundle does not provide a separate Python module process.
            try:
                if direction == "office-to-pdf":
                    returncode = conversion_worker.office_to_pdf(source, output, kind)
                else:
                    convert = conversion_worker.pdf_to_word if kind == "docx" else conversion_worker.pdf_to_slides
                    convert(source, output)
                    returncode = 0
            except Exception as exc:
                raise WorkspaceError("conversion_failed", "This document could not be converted. Check that it opens normally.") from exc
        else:
            command = [sys.executable, "-m", "app.services.conversion_worker", direction, kind, str(source), str(output)]
            try:
                process = subprocess.Popen(command, cwd=Path(__file__).resolve().parents[3],
                                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                           creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            except OSError as exc:
                raise WorkspaceError("conversion_failed", "The conversion could not be started.") from exc
            try:
                deadline = time.monotonic() + 180
                while process.poll() is None:
                    context.checkpoint()
                    if time.monotonic() >= deadline:
                        raise WorkspaceError("conversion_timeout", "Conversion took too long. Try a smaller document.")
                    time.sleep(.1)
            finally:
                if process.poll() is None:
                    process.kill()
                    process.wait()
            returncode = process.returncode
        if returncode == 2:
            raise WorkspaceError("renderer_unavailable", "Office-to-PDF requires Microsoft Office on Windows or LibreOffice on the server.", 503)
        if returncode != 0 or not output.is_file():
            raise WorkspaceError("conversion_failed", "This document could not be converted. Check that it opens normally.")
        if extension == "pdf":
            with open_pdf(output) as document:
                pages = document.page_count
        shutil.copyfile(output, context.output_path)
    media = {"pdf": "application/pdf",
             "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
             "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation"}[extension]
    return OperationResult(media, {"pages": pages, "files": 1})
