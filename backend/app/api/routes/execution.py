import json
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import APIRouter, File, Form, UploadFile

from app.errors import WorkspaceError
from app.services.execution.models import InputFile
from app.services.execution.registry import get_operation
from app.services.execution.runner import ExecutionResponse
from app.services.storage.temporary import display_filename
from app.services.storage.uploads import stage_upload
from app.services.validation.files import validate_file

router = APIRouter(prefix="/execute", tags=["execution"])
MAX_BATCH_BYTES = 500 * 1024 * 1024


def output_filename(value: object, default: str, extension: str) -> str:
    name = display_filename(value) if isinstance(value, str) and value.strip() else default
    name = name.strip(". ")[:150] or default
    suffix = "." + extension
    return name if name.lower().endswith(suffix) else name + suffix


@router.post("/{tool_id}")
def execute_tool(tool_id: str, files: list[UploadFile] = File(...), options: str = Form("{}")) -> ExecutionResponse:
    directory = None
    try:
        if sum(file.size or 0 for file in files) > MAX_BATCH_BYTES:
            raise WorkspaceError("batch_too_large", "The combined files exceed the 500 MB limit.", 413)
        try:
            settings = json.loads(options)
        except ValueError as exc:
            raise WorkspaceError("invalid_options", "The operation options are invalid.") from exc
        if not isinstance(settings, dict):
            raise WorkspaceError("invalid_options", "The operation options are invalid.")
        operation = get_operation(tool_id, settings)
        if not operation.min_files <= len(files) <= operation.max_files:
            raise WorkspaceError("file_count", f"Choose {operation.min_files} to {operation.max_files} files.")
        filename = output_filename(settings.get("output_name"), operation.default_name, operation.extension)
        directory = TemporaryDirectory(prefix="docforge-execution-")
        root = Path(directory.name)
        staged = []
        total = 0
        for file in files:
            info = validate_file(file.file, file.filename or "document")
            if info.extension not in operation.extensions:
                raise WorkspaceError("unsupported_format", f"{info.filename}: This format is not supported by this tool.")
            total += info.size
            if total > MAX_BATCH_BYTES:
                raise WorkspaceError("batch_too_large", "The combined files exceed the 500 MB limit.", 413)
            staged.append(InputFile(stage_upload(file, root, info.extension), info.filename))
        response = ExecutionResponse(directory, operation, tuple(staged), settings, filename)
        directory = None  # The execution worker owns cleanup from here.
        return response
    finally:
        for file in files:
            file.file.close()
        if directory is not None:
            directory.cleanup()
