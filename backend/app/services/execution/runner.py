import asyncio
import json
import logging
import struct
from pathlib import Path
from queue import Empty, Full, Queue
from tempfile import TemporaryDirectory
from threading import Event, Thread
from typing import AsyncIterator

from fastapi.responses import StreamingResponse

from app.errors import WorkspaceError
from .models import ExecutionCancelled, ExecutionContext, InputFile, Operation

logger = logging.getLogger(__name__)
OUTPUT_CHUNK = 256 * 1024


def encode_frame(event: dict | bytes) -> bytes:
    """A one-byte kind and four-byte length precede each JSON or binary payload."""
    binary = isinstance(event, bytes)
    payload = event if binary else json.dumps(event, separators=(",", ":")).encode()
    return struct.pack("!BI", 1 if binary else 0, len(payload)) + payload


class ExecutionResponse(StreamingResponse):
    def __init__(self, directory: TemporaryDirectory, operation: Operation, files: tuple[InputFile, ...],
                 options: dict, filename: str):
        self.stop = Event()
        events: Queue = Queue(maxsize=8)

        def emit(event: dict | bytes) -> None:
            while not self.stop.is_set():
                try:
                    events.put(event, timeout=.1)
                    return
                except Full:
                    continue
            raise ExecutionCancelled()

        def run() -> None:
            try:
                output = Path(directory.name) / "result"
                context = ExecutionContext(files, options, output,
                    lambda percent, message: emit({"type": "progress", "percent": percent, "message": message}),
                    self.stop.is_set)
                emit({"type": "progress", "percent": 5, "message": "Validating documents"})
                result = operation.run(context)
                context.checkpoint()
                emit({"type": "result", "filename": filename, "media_type": result.media_type,
                      "size": output.stat().st_size, "summary": result.summary})
                with output.open("rb") as stream:
                    while chunk := stream.read(OUTPUT_CHUNK):
                        emit(chunk)
                emit({"type": "complete"})
            except ExecutionCancelled:
                pass
            except WorkspaceError as exc:
                try:
                    emit({"type": "error", "code": exc.code, "message": exc.message})
                except ExecutionCancelled:
                    pass
            except Exception:
                logger.exception("Document execution failed")
                try:
                    emit({"type": "error", "code": "execution_failed", "message": "The operation failed. Please try again."})
                except ExecutionCancelled:
                    pass
            finally:
                directory.cleanup()

        def next_event():
            try:
                return events.get(timeout=.2)
            except Empty:
                return None

        async def stream() -> AsyncIterator[bytes]:
            worker = Thread(target=run, name="docforge-execution", daemon=True)
            worker.start()
            try:
                while True:
                    event = await asyncio.to_thread(next_event)
                    if event is None:
                        if not worker.is_alive():
                            break
                        continue
                    yield encode_frame(event)
                    if isinstance(event, dict) and event["type"] in {"complete", "error"}:
                        break
            finally:
                self.stop.set()

        super().__init__(stream(), media_type="application/vnd.docforge.execution",
                         headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            self.stop.set()
