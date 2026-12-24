# Tool execution

Executable tools share the request-scoped execution framework. Page selection uses the page workspace, suggested removals use the review workspace, and direct conversions use the transformation workspace. Merge PDF remains the reference for ordered multi-file workflows.

## Backend

Register an `Operation` in `app.services.execution.registry`. Its function receives an `ExecutionContext` containing ordered, temporary input paths, options, an output path, a progress callback and a cancellation checkpoint. Return an `OperationResult` after writing the output. The runner owns cleanup.

Submit multipart files under `files` to `POST /execute/{tool_id}` with an optional JSON `options` field. Merge accepts `output_name`. Requests are limited to 20 PDFs, 100 MiB each and 500 MiB combined.

The response uses `application/vnd.docforge.execution`. Each frame has a one-byte kind and a four-byte unsigned big-endian length. Kind 0 contains UTF-8 JSON events (`progress`, `result`, `complete`, `error`). Kind 1 contains raw output bytes. Errors after streaming begins arrive as events. The browser verifies the final byte count before offering the download.

Batch processing applies one supported action to each PDF sequentially and includes a `summary.json` with per-file outcomes in the ZIP. Image replacement selects an embedded image and replaces every occurrence of that image. Image resizing preserves aspect ratio and does not enlarge smaller images.

The existing PDF ⇄ DOCX and PDF ⇄ PPTX tools support both directions. PDF-to-Word uses pdf2docx for editable text and approximate layout. PDF-to-PowerPoint places each page as an image on a slide. Office-to-PDF uses LibreOffice when available, or Microsoft Word/PowerPoint on Windows. Conversion runs in an isolated worker with a 180-second timeout and a 300-page PDF limit.

Merge retains the first input's supported descriptive metadata, combines document bookmarks with adjusted page numbers, and appends pages through the shared PDF exporter. Page order, dimensions and rotations are preserved.

## Frontend

`useToolExecution` consumes the framed stream and owns the resulting object URL. The URL is released when the input order changes, the result is cleared or the workspace unmounts. The workspace shares upload validation, PDF.js preview and execution panels. Folder selection is available when the browser supports directory inputs.

## Hosting

The API needs temporary disk space and enough memory for the output PDF. Streaming proxies must allow the response through without buffering. Hosting platforms may impose lower request size and execution time limits. Processing is request-scoped and is not resumable after disconnection.
