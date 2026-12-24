from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

import pymupdf

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.page_operations.models import create_plan
from app.services.page_operations.extraction import extract_pages
from app.services.page_operations.selection import parse_ranges
from app.services.pdf.export import append_plan
from app.services.pdf.loader import open_pdf


def split_document(context: ExecutionContext) -> OperationResult:
    with open_pdf(context.files[0].path) as document:
        count = document.page_count
        pages = create_plan(count)
        mode = context.options.get("mode", "every")
        if mode == "every":
            size = context.options.get("size", 1)
            if isinstance(size, bool) or not isinstance(size, int) or size < 1:
                raise WorkspaceError("invalid_options", "Choose a positive number of pages per file.")
            groups = [range(start, min(start + size, count)) for start in range(0, count, size)]
        elif mode == "ranges":
            text = context.options.get("ranges")
            if not isinstance(text, str) or len(text) > 10000:
                raise WorkspaceError("invalid_range", "Enter page ranges such as 1-3;4-6.")
            groups = [parse_ranges(count, group.strip()) for group in text.split(";")]
        else:
            raise WorkspaceError("invalid_options", "Choose a valid split option.")
        if not groups or len(groups) > 1000:
            raise WorkspaceError("too_many_files", "Split into no more than 1,000 files at a time.")
        context.report(10, "Preparing PDF files")
        with ZipFile(context.output_path, "w", compression=ZIP_DEFLATED, compresslevel=1) as archive:
            for number, indices in enumerate(groups, 1):
                context.checkpoint()
                with pymupdf.open() as output:
                    append_plan(output, document, extract_pages(pages, indices))
                    archive.writestr(f"part-{number:03}.pdf", output.tobytes(garbage=3, deflate=True))
                context.report(10 + round(80 * number / len(groups)), f"Prepared file {number} of {len(groups)}")
    return OperationResult("application/zip", {"pages": sum(len(group) for group in groups), "files": len(groups)})
