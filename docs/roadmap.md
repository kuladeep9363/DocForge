# DocForge development roadmap

## Completed foundations

Milestones 1–6 established the workspace, registry, upload and validation flow, PDF core, page plans, execution streaming and Merge PDF.

## Implemented workflows

- Page editing — split, delete, extract, rotate, reorder, duplicate, insert blank, visual page editor, reverse and odd/even extraction.
- Document utilities — lossless PDF optimization, text watermark, headers and footers, page numbers, metadata viewer and flattening of annotations and forms.
- Review — blank-page and consecutive-duplicate detection, plus lecture slide cleanup. Suggestions are reviewed in the page workspace before saving.
- Student workflows — range extraction, semester notes merging and assignment binding reuse the page and merge services.
- Images — images to PDF, PDF pages to PNG/JPG, and embedded-image extraction.
- Office conversion — PDF ⇄ DOCX and PDF ⇄ PPTX, using the existing unified tool routes.
- Image utilities — resize, compress and replace selected embedded images.
- Batch — selected PDF actions with per-file results and a combined ZIP.

## Remaining work

- PDF password workflows — planned, including support for authorized access to encrypted documents.
- Batch processing — additional actions and non-PDF batches can extend the existing framework. Folder selection is available in multi-file workflows.
- Release validation — representative scanned and large PDFs, visual quality checks, accessibility, hosting limits and dependency licensing.

## Limitations

Compression optimizes PDF structure without reducing image quality and may leave file size unchanged. Text overlays currently support basic English characters. Review uses bounded visual and text comparisons, so suggestions can miss matches or flag unrelated slides. Always review before saving. Review is limited to 2,000 pages.

## Integration

Register backend operations in `backend/app/services/execution/registry.py` and frontend tools in `frontend/src/lib/tools.ts`. Reuse the existing upload, preview, execution and download components. Keep document processing in services and temporary files scoped to each request.
