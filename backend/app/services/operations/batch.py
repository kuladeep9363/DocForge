import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionCancelled, ExecutionContext, OperationResult
from app.services.storage.temporary import display_filename

PDF_BATCH_TOOLS = ("compress-pdf", "reverse-pages", "odd-pages", "even-pages", "flatten-pdf")


def batch_documents(context: ExecutionContext) -> OperationResult:
    from app.services.execution.registry import get_operation

    tool = context.options.get("tool")
    if tool not in PDF_BATCH_TOOLS:
        raise WorkspaceError("invalid_options", "Choose a supported batch action.")
    operation = get_operation(tool)
    results = []
    with TemporaryDirectory(prefix="batch-", dir=context.output_path.parent) as temporary:
        with ZipFile(context.output_path, "w", ZIP_DEFLATED, compresslevel=1) as archive:
            for index, source in enumerate(context.files):
                context.checkpoint()
                output = Path(temporary) / f"result-{index}.pdf"
                def report(percent, message, position=index):
                    context.report(round((position * 100 + percent) / len(context.files)),
                                   f"File {position + 1} of {len(context.files)}")
                child = ExecutionContext((source,), {}, output, report, context.cancelled)
                try:
                    operation.run(child)
                    child.checkpoint()
                    name = f"{index + 1:02}-{display_filename(Path(source.name).stem)}.pdf"
                    archive.write(output, name)
                    results.append({"file": source.name, "output": name, "status": "completed"})
                except ExecutionCancelled:
                    raise
                except WorkspaceError as exc:
                    results.append({"file": source.name, "status": "failed", "message": exc.message})
                except Exception:
                    results.append({"file": source.name, "status": "failed", "message": "This file could not be processed."})
                finally:
                    output.unlink(missing_ok=True)
            archive.writestr("summary.json", json.dumps(results, indent=2))
    succeeded = sum(item["status"] == "completed" for item in results)
    return OperationResult("application/zip", {"files": succeeded, "failed": len(results) - succeeded,
                           "batch_results": results})
