import pymupdf

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.page_operations.models import PageRef, create_plan
from app.services.page_operations.selection import parse_ranges, select_even, select_indices, select_odd
from app.services.page_operations.deletion import delete_pages
from app.services.page_operations.duplication import duplicate_pages
from app.services.page_operations.extraction import extract_pages
from app.services.page_operations.rotation import rotate_pages
from app.services.page_operations.reorder import reorder_pages
from app.services.page_operations.reverse import reverse_pages
from app.services.pdf.export import append_plan
from app.services.pdf.loader import open_pdf


def page_tool(context: ExecutionContext, kind: str) -> OperationResult:
    with open_pdf(context.files[0].path) as document:
        pages = create_plan(document.page_count)
        options = context.options
        context.report(15, "Preparing pages")
        if kind == "reverse":
            result = reverse_pages(pages)
        elif kind in ("odd", "even"):
            positions = select_odd(len(pages)) if kind == "odd" else select_even(len(pages))
            result = extract_pages(pages, positions)
        elif kind == "ranges":
            ranges = options.get("ranges")
            if not isinstance(ranges, str) or len(ranges) > 10000:
                raise WorkspaceError("invalid_range", "Enter page ranges such as 1-3,5.")
            result = extract_pages(pages, parse_ranges(len(pages), ranges))
        elif kind == "editor":
            entries = options.get("pages")
            if not isinstance(entries, list) or not 1 <= len(entries) <= 10000:
                raise WorkspaceError("invalid_page", "Choose between 1 and 10,000 pages.")
            result = tuple(PageRef(str(i), entry.get("sourceIndex"), entry.get("rotation", 0))
                           for i, entry in enumerate(entries) if isinstance(entry, dict))
            if len(result) != len(entries):
                raise WorkspaceError("invalid_page", "The page selection is invalid.")
        elif kind == "reorder":
            order = options.get("order")
            if not isinstance(order, list):
                raise WorkspaceError("invalid_order", "Choose a page order.")
            result = reorder_pages(pages, order)
        elif kind == "insert":
            after = options.get("after", 0)
            number = options.get("count", 1)
            if (isinstance(after, bool) or not isinstance(after, int) or not 0 <= after <= len(pages)
                    or isinstance(number, bool) or not isinstance(number, int) or not 1 <= number <= 100):
                raise WorkspaceError("invalid_options", "Choose a valid position and 1–100 blank pages.")
            with pymupdf.open() as output:
                if after:
                    append_plan(output, document, pages[:after])
                reference = document.load_page(min(after, len(pages) - 1)).cropbox
                for _ in range(number):
                    output.new_page(width=reference.width, height=reference.height)
                if after < len(pages):
                    append_plan(output, document, pages[after:])
                context.checkpoint()
                output.save(context.output_path, garbage=3, deflate=True)
                return OperationResult("application/pdf", {"pages": output.page_count, "files": 1})
        else:
            indices = options.get("indices")
            if not isinstance(indices, list):
                raise WorkspaceError("invalid_page", "Select at least one page.")
            selected = select_indices(len(pages), indices)
            if not selected:
                raise WorkspaceError("no_pages", "Select at least one page.")
            if kind == "delete":
                result = delete_pages(pages, selected)
            elif kind == "extract":
                result = extract_pages(pages, sorted(selected))
            elif kind == "duplicate":
                result = duplicate_pages(pages, selected)
            elif kind == "rotate":
                degrees = options.get("degrees", 90)
                if degrees not in (-90, 90, 180) or isinstance(degrees, bool):
                    raise WorkspaceError("invalid_rotation", "Choose a valid rotation.")
                result = rotate_pages(pages, selected, degrees)
            else:
                raise WorkspaceError("unknown_tool", "This tool is unavailable.")
        if not result:
            raise WorkspaceError("no_pages", "Keep at least one page in the PDF.")
        context.checkpoint()
        with pymupdf.open() as output:
            append_plan(output, document, result)
            context.report(85, "Saving PDF")
            output.save(context.output_path, garbage=3, deflate=True)
        return OperationResult("application/pdf", {"pages": len(result), "files": 1})
