# PDF core

The core provides document primitives without implementing individual tools.

## Backend

Use `open_pdf(path)` from `app.services.pdf.loader` as a context manager. Call `read_pdf_info`, `render_thumbnail`, and `export_pages` while the document is open. Page indices are zero-based. Display numbers are one-based. Page dimensions are unrotated PDF points, with rotation reported separately.

The stateless HTTP endpoints accept multipart uploads in the `file` field.

| Endpoint | Additional input | Response |
| --- | --- | --- |
| `POST /pdf/inspect` | None | Metadata, page models and bookmarks |
| `POST /pdf/thumbnail/{page_index}` | Optional `width` query, 32–512 | PNG |
| `POST /pdf/export` | `indices` form field containing a JSON array | PDF in the supplied order |

Export accepts repeated indices and up to 10,000 entries. Each request owns and removes its temporary workspace. The HTTP endpoints reopen the uploaded document per request. For multiple operations within one backend workflow, reuse one open document context. MuPDF access is serialized within a process.

## Frontend

`PageWorkspace` accepts a PDF.js document, an optional source-index `pageOrder`, and an `onSelectionChange` callback. Selection indices refer to positions in the displayed order. `selectedPageIndices` converts them to ordered source indices for export. Thumbnails render locally as they enter view. Groups of 48 pages limit the number of mounted tiles.

The workspace supports range selection, Ctrl/Command toggling, arrow keys, Home/End, select/deselect all, thumbnail sizing, and preview zoom. It does not modify files.

## Deployment

PyMuPDF is available under AGPL or an Artifex commercial license. Review the applicable license before distributing or hosting the product. Upload limits, execution time, temporary disk space, and worker memory depend on the hosting platform. The application currently allows files up to 100 MiB.
