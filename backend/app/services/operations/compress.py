from shutil import copyfile

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf


def compress_document(context: ExecutionContext) -> OperationResult:
    level = context.options.get("level", "balanced")
    settings = {"fast": 1, "balanced": 3, "compact": 4}
    if level not in settings:
        raise WorkspaceError("invalid_options", "Choose a valid compression level.")
    source = context.files[0].path
    original = source.stat().st_size
    with open_pdf(source) as document:
        count = document.page_count
        context.report(25, "Optimizing PDF")
        document.save(context.output_path, garbage=settings[level], deflate=True, use_objstms=1)
    context.checkpoint()
    if context.output_path.stat().st_size > original:
        copyfile(source, context.output_path)
    size = context.output_path.stat().st_size
    return OperationResult("application/pdf", {"pages": count, "files": 1,
                           "original_bytes": original, "output_bytes": size})
