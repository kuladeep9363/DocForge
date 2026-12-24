# DocForge

A light-first document workspace with optional dark mode. PDF editing, compression, review, image conversion and student workflows share the execution framework. See the roadmap for remaining limitations.

## Frontend

From `frontend`, run `npm ci` followed by `npm run dev`. Run `npm test` for registry and file-selection tests and `npm run build` for a production build and type check.

The tool registry lives in `frontend/src/lib/tools.ts`. Add tool entries there to expose them in search, the library, and the tool detail route.

## Backend

From `backend`, create a virtual environment with `python -m venv .venv`. Activate it and install development dependencies with `python -m pip install -r requirements-dev.txt`.

Run `python -m uvicorn app.main:app --reload` for the API. The health endpoint is at `/health`. Run `python -m pytest` from the backend directory to check it.

Run both services for file selection and validation. Vite proxies `/api` to the backend on port 8000. In production, route `/api/*` to the corresponding backend routes without the `/api` prefix. Set `VITE_API_BASE_URL` if the same-origin API path differs.

Files are uploaded temporarily for format and size validation. The API closes each upload after validation. PDF previews run locally with PDF.js. The current limit is 100 MiB per file and 20 files for multi-file tools. Hosting request limits may be lower.

For a different local backend port, set `DOCFORGE_API_TARGET` before starting Vite, for example `http://127.0.0.1:8001`. Restart the API after backend changes when running without `--reload`. Install the updated requirements to include Pillow.

## Structure

The frontend contains the workspace, shared components, theme tokens, and tool registry. The backend contains FastAPI routes, validation, temporary workspace utilities, and reusable PDF primitives.

See [the PDF core guide](docs/pdf-core.md) for API contracts, page ordering, resource ownership, and deployment considerations.

See [the page operations guide](docs/page-operations.md) for draft composition, selection, and keyboard controls.

See [the execution guide](docs/tool-execution.md) for the Merge PDF workflow, API protocol and hosting limits.

See [the development roadmap](docs/roadmap.md) for planned workflows and milestones.

Production hosting must serve the frontend entry point for client-side routes such as `/tools/merge-pdf`.

