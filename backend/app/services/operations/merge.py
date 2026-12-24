import pymupdf

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf, pdf_session
from app.services.pdf.export import append_document


def merge_documents(context: ExecutionContext) -> OperationResult:
    """Append documents in order, keeping original page geometry and rotations."""
    total_pages = 0
    bookmarks: list[list] = []
    metadata: dict[str, str] = {}
    with pdf_session(), pymupdf.open() as output:
        for position, source in enumerate(context.files):
            context.checkpoint()
            try:
                with open_pdf(source.path) as document:
                    if position == 0:
                        metadata = {key: value for key, value in (document.metadata or {}).items()
                                    if key in {"title", "author", "subject", "keywords", "creator"} and value}
                    for level, title, page in document.get_toc(simple=True):
                        if 1 <= page <= document.page_count:
                            level = max(1, min(int(level), bookmarks[-1][0] + 1 if bookmarks else 1))
                            bookmarks.append([level, title, total_pages + page])
                    append_document(output, document)
                    total_pages += document.page_count
            except WorkspaceError as exc:
                raise WorkspaceError(exc.code, f"{source.name}: {exc.message}", exc.status_code) from exc
            context.report(10 + round(75 * (position + 1) / len(context.files)),
                           f"Added {position + 1} of {len(context.files)} documents")
        context.checkpoint()
        if metadata:
            output.set_metadata(metadata)
        if bookmarks:
            output.set_toc(bookmarks)
        context.report(90, "Saving merged PDF")
        output.save(context.output_path, garbage=3, deflate=True)
    return OperationResult("application/pdf", {"pages": total_pages, "files": len(context.files)})
