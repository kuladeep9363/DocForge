import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.routes.files import router as files_router
from app.api.routes.pdf import router as pdf_router
from app.api.routes.execution import router as execution_router
from app.errors import WorkspaceError

logger = logging.getLogger(__name__)
app = FastAPI(title="DocForge API", version="0.3.0")
app.include_router(files_router)
app.include_router(pdf_router)
app.include_router(execution_router)


@app.exception_handler(WorkspaceError)
async def workspace_error_handler(request: Request, exc: WorkspaceError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"error": {"code": exc.code, "message": exc.message}})


@app.exception_handler(RequestValidationError)
async def request_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"error": {"code": "invalid_request", "message": "Please select a file and try again."}})


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Unexpected workspace error", exc_info=exc)
    return JSONResponse(status_code=500, content={"error": {"code": "server_error", "message": "Something went wrong. Please try again."}})


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}


