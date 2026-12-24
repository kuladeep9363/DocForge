from app.errors import WorkspaceError
from app.services.operations.merge import merge_documents
from app.services.operations.split import split_document
from app.services.operations.page_tools import page_tool
from app.services.operations.page_text import format_pages, view_metadata
from app.services.operations.compress import compress_document
from app.services.operations.page_review import review_pages
from app.services.operations.pdf_images import images_to_pdf, pdf_to_images
from app.services.operations.flatten import flatten_document
from app.services.operations.image_tools import image_batch, replace_embedded_image
from app.services.operations.batch import batch_documents
from app.services.operations.conversion import convert_office
from functools import partial
from .models import Operation

OPERATIONS = {
    "pdf-word": Operation(partial(convert_office, kind="docx"), ("pdf",), 1, 1, "converted", "docx"),
    "pdf-powerpoint": Operation(partial(convert_office, kind="pptx"), ("pdf",), 1, 1, "converted", "pptx"),
    "resize-images": Operation(partial(image_batch, kind="resize"), ("jpg", "jpeg", "png", "webp"), 1, 20, "resized-images", "zip"),
    "compress-images": Operation(partial(image_batch, kind="compress"), ("jpg", "jpeg", "png", "webp"), 1, 20, "compressed-images", "zip"),
    "replace-images": Operation(replace_embedded_image, ("pdf", "jpg", "jpeg", "png", "webp"), 1, 2, "updated", "pdf"),
    "batch": Operation(batch_documents, ("pdf",), 1, 20, "batch-results", "zip"),
    "merge-pdf": Operation(merge_documents, ("pdf",), 2, 20, "merged", "pdf"),
    "semester-merger": Operation(merge_documents, ("pdf",), 2, 20, "semester-notes", "pdf"),
    "assignment-binder": Operation(merge_documents, ("pdf",), 2, 20, "assignment", "pdf"),
    "smart-extractor": Operation(partial(page_tool, kind="ranges"), ("pdf",), 1, 1, "extracted", "pdf"),
    "split-pdf": Operation(split_document, ("pdf",), 1, 1, "split-pages", "zip"),
    **{f"{kind}-pages": Operation(partial(page_tool, kind=kind), ("pdf",), 1, 1, name, "pdf")
       for kind, name in (("delete", "updated"), ("extract", "extracted"), ("rotate", "rotated"),
                          ("reorder", "reordered"), ("duplicate", "duplicated"))},
    "insert-blank": Operation(partial(page_tool, kind="insert"), ("pdf",), 1, 1, "with-blanks", "pdf"),
    "pdf-editor": Operation(partial(page_tool, kind="editor"), ("pdf",), 1, 1, "edited", "pdf"),
    "reverse-pages": Operation(partial(page_tool, kind="reverse"), ("pdf",), 1, 1, "reversed", "pdf"),
    "odd-pages": Operation(partial(page_tool, kind="odd"), ("pdf",), 1, 1, "odd-pages", "pdf"),
    "even-pages": Operation(partial(page_tool, kind="even"), ("pdf",), 1, 1, "even-pages", "pdf"),
    "header-footer": Operation(partial(format_pages, kind="header"), ("pdf",), 1, 1, "headers-footers", "pdf"),
    "page-numbers": Operation(partial(format_pages, kind="numbers"), ("pdf",), 1, 1, "numbered", "pdf"),
    "watermark": Operation(partial(format_pages, kind="watermark"), ("pdf",), 1, 1, "watermarked", "pdf"),
    "metadata": Operation(view_metadata, ("pdf",), 1, 1, "metadata", "json"),
    "compress-pdf": Operation(compress_document, ("pdf",), 1, 1, "compressed", "pdf"),
    "remove-blank": Operation(partial(review_pages, kind="blank"), ("pdf",), 1, 1, "cleaned", "pdf"),
    "detect-duplicates": Operation(partial(review_pages, kind="duplicate"), ("pdf",), 1, 1, "cleaned", "pdf"),
    "lecture-cleaner": Operation(partial(review_pages, kind="lecture"), ("pdf",), 1, 1, "cleaned-slides", "pdf"),
    "pdf-images": Operation(pdf_to_images, ("pdf",), 1, 1, "pdf-pages", "zip"),
    "extract-images": Operation(partial(pdf_to_images, embedded=True), ("pdf",), 1, 1, "embedded-images", "zip"),
    "flatten-pdf": Operation(flatten_document, ("pdf",), 1, 1, "flattened", "pdf"),
}


def get_operation(tool_id: str, options: dict | None = None) -> Operation:
    if tool_id in ("pdf-word", "pdf-powerpoint") and (options or {}).get("direction") == "office-to-pdf":
        kind = "docx" if tool_id == "pdf-word" else "pptx"
        return Operation(partial(convert_office, kind=kind), (kind,), 1, 1, "converted", "pdf")
    if tool_id == "pdf-images" and (options or {}).get("direction") == "images-to-pdf":
        return Operation(images_to_pdf, ("jpg", "jpeg", "png", "webp"), 1, 20, "images", "pdf")
    operation = OPERATIONS.get(tool_id)
    if operation is None:
        raise WorkspaceError("unknown_tool", "This tool is not available for execution.", 404)
    return operation
