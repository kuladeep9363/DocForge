from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf


def flatten_document(context: ExecutionContext) -> OperationResult:
    with open_pdf(context.files[0].path) as document:
        context.checkpoint()
        count = document.page_count
        document.bake(annots=True, widgets=True)
        context.checkpoint()
        document.save(context.output_path, garbage=3, deflate=True)
        return OperationResult("application/pdf", {"pages": count, "files": 1})
