# Production readiness

## Verification

The backend test suite includes a smoke test for every registered operation using generated sample files. The frontend test suite covers registry, file selection, page drafts and stream decoding. Run the commands in the README from their respective directories.

The smoke tests exercise processing services directly. They do not replace browser end-to-end tests or load tests. Native Office-to-PDF rendering depends on an installed desktop Office application or LibreOffice and needs separate verification on the deployment host.

The hosted frontend, direct tool route and API health endpoint were checked. Generated sample inputs completed through the deployed API for every registered operation using the default direction. PDF-to-Word and PDF-to-PowerPoint initially failed on the hosted runtime and now run in the function process.

## Deployment

Deploy the frontend as a Vite project with `frontend` as its root. The included Vercel configuration supports direct navigation to the application routes. The build command is `npm run build` and the output directory is `dist`.

The current Vercel projects are [DocForge](https://docforge-xi.vercel.app) and [the API](https://docforge-api-delta.vercel.app). The frontend rewrite points at the API project. If the API domain changes, update the rewrite in `frontend/vercel.json`.

The deployments were made through the CLI. Automatic deployments from GitHub require installing the Vercel GitHub integration and connecting both projects to the repository.

The API needs a Python host that supports the FastAPI application in `backend/app/main.py`. Route the frontend's `/api/*` requests to the API host without the `/api` prefix. Alternatively, set `VITE_API_BASE_URL` at build time to the API base URL if cross-origin requests are supported by the host.

Vercel function request size, runtime and package limits may constrain document workloads. Office-to-PDF requires a rendering environment that provides Office or LibreOffice; the standard Vercel Python runtime does not provide these applications. Verify the full conversion and download workflow on the chosen backend host before declaring production readiness.

Official references

- [Vercel Vite deployment](https://vercel.com/docs/frameworks/frontend/vite)
- [Vercel FastAPI deployment](https://vercel.com/docs/frameworks/backend/fastapi)
- [Vercel function limits](https://vercel.com/docs/functions/limitations)

## Operational limitations

Downloads are assembled as browser Blobs, so large results consume browser memory. Production workload limits and concurrent processing capacity have not been benchmarked. The production build also reports a large JavaScript chunk.

On Vercel, conversions run in the function process. Local conversions retain their isolated worker and timeout. Function execution limits apply to hosted conversions.

A dedicated security audit was not performed in this pass. Production approval requires a separate qualified review.
