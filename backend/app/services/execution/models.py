from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path


class ExecutionCancelled(Exception):
    pass


@dataclass(frozen=True)
class InputFile:
    path: Path
    name: str


@dataclass(frozen=True)
class ExecutionContext:
    files: tuple[InputFile, ...]
    options: dict
    output_path: Path
    report: Callable[[int, str], None]
    cancelled: Callable[[], bool]

    def checkpoint(self) -> None:
        if self.cancelled():
            raise ExecutionCancelled()


@dataclass(frozen=True)
class OperationResult:
    media_type: str
    summary: dict


@dataclass(frozen=True)
class Operation:
    run: Callable[[ExecutionContext], OperationResult]
    extensions: tuple[str, ...]
    min_files: int
    max_files: int
    default_name: str
    extension: str
