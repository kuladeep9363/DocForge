import json
import re
from difflib import SequenceMatcher

import pymupdf

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.operations.page_tools import page_tool
from app.services.pdf.loader import open_pdf


def _sample(page):
    rect = page.rect
    scale = min(128 / max(rect.width, 1), 128 / max(rect.height, 1))
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), colorspace=pymupdf.csGRAY, alpha=False)
    return pix.samples, (pix.width, pix.height)


def _distance(left, right):
    a, shape_a = left
    b, shape_b = right
    if shape_a != shape_b or not a or len(a) != len(b):
        return 1.0
    return sum(abs(x - y) for x, y in zip(a, b)) / (255 * len(a))


def _slide_number(page):
    # Restrict candidates to isolated numbers in the bottom margin.
    for word in reversed(page.get_text("words")):
        if word[1] > page.cropbox.height * .82 and re.fullmatch(r"\d{1,4}", word[4]):
            return word[4]
    return None


def review_pages(context: ExecutionContext, kind: str) -> OperationResult:
    if not context.options.get("analyze"):
        return page_tool(context, kind="delete")
    with open_pdf(context.files[0].path) as document:
        count = document.page_count
        if count > 2000:
            raise WorkspaceError("review_limit", "Review up to 2,000 pages at a time.")
        candidates = []
        previous = None
        for index in range(count):
            context.checkpoint()
            page = document.load_page(index)
            sample = _sample(page)
            text = " ".join(page.get_text().split())
            number = _slide_number(page) if kind == "lecture" else None
            if kind == "blank":
                if not text and sum(value < 245 for value in sample[0]) <= len(sample[0]) * .001:
                    candidates.append(index)
            elif previous is not None:
                old_index, old_sample, old_text, old_number = previous
                distance = _distance(old_sample, sample)
                if kind == "duplicate":
                    match = distance == 0 and old_text == text
                else:
                    similarity = SequenceMatcher(None, old_text[:8000], text[:8000], autojunk=True).ratio()
                    match = (distance < .025 and similarity > .85) or (
                        number is not None and number == old_number and distance < .18 and similarity > .55)
                if match:
                    # Keep the final page of each consecutive group.
                    candidates.append(old_index)
            previous = (index, sample, text, number)
            if index % 20 == 0:
                context.report(10 + round(75 * (index + 1) / count), "Reviewing pages")
        report = {"review": True, "indices": candidates, "pages": count}
        from pathlib import Path
        Path(context.output_path).write_text(json.dumps(report), encoding="utf-8")
        return OperationResult("application/json", report)
