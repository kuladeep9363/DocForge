import json
from pathlib import Path

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf


def format_pages(context: ExecutionContext, kind: str) -> OperationResult:
    with open_pdf(context.files[0].path) as document:
        options = context.options
        text = options.get("text", "")
        if not isinstance(text, str) or len(text) > 120:
            raise WorkspaceError("invalid_options", "Enter up to 120 characters.")
        if kind == "watermark" and not text.strip():
            raise WorkspaceError("invalid_options", "Enter watermark text.")
        if kind == "header" and not text.strip() and not str(options.get("footer", "")).strip():
            raise WorkspaceError("invalid_options", "Enter a header or footer.")
        footer = options.get("footer", "")
        if not isinstance(footer, str) or len(footer) > 120:
            raise WorkspaceError("invalid_options", "Enter a footer of up to 120 characters.")
        if any(not 32 <= ord(char) <= 126 for char in text + footer):
            raise WorkspaceError("unsupported_text", "Use basic English letters, numbers and punctuation for this tool.")
        start = options.get("start", 1)
        if isinstance(start, bool) or not isinstance(start, int) or not 1 <= start <= 999999:
            raise WorkspaceError("invalid_options", "Choose a starting number between 1 and 999999.")
        for index in range(document.page_count):
            context.checkpoint()
            page = document.load_page(index)
            # Work in the unrotated page coordinate system.
            rect = page.rect * page.derotation_matrix
            if kind == "watermark":
                font_size = min(52, max(8, (rect.width - 40) / max(1, len(text) * .55)))
                import pymupdf
                width = pymupdf.get_text_length(text, fontname="helv", fontsize=font_size)
                if width > rect.width - 12 or rect.height < font_size:
                    raise WorkspaceError("text_does_not_fit", "The watermark does not fit on this page.")
                page.insert_text(((rect.width - width) / 2, rect.height / 2), text,
                                 fontsize=font_size, fontname="helv", fill_opacity=.22, overlay=True)
            else:
                top, bottom = (text, footer) if kind == "header" else ("", str(start + index))
                for value, box in ((top, (12, 8, rect.width - 12, 28)),
                                   (bottom, (12, rect.height - 28, rect.width - 12, rect.height - 8))):
                    if value and page.insert_textbox(box, value, fontsize=10, fontname="helv", align=1) < 0:
                        raise WorkspaceError("text_does_not_fit", "The text does not fit on this page.")
            if index % 25 == 0:
                context.report(10 + round(75 * (index + 1) / document.page_count), "Adding text to pages")
        document.save(context.output_path, garbage=3, deflate=True)
        return OperationResult("application/pdf", {"pages": document.page_count, "files": 1})


def view_metadata(context: ExecutionContext) -> OperationResult:
    with open_pdf(context.files[0].path) as document:
        details = {"pages": document.page_count, **(document.metadata or {})}
        Path(context.output_path).write_text(json.dumps(details, indent=2, ensure_ascii=False), encoding="utf-8")
        return OperationResult("application/json", {"pages": document.page_count, "metadata": details})
