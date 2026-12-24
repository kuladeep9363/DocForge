import base64
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

import pymupdf
from PIL import Image, ImageOps, UnidentifiedImageError

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf

MAX_PIXELS = 40_000_000


def load_image(path: Path) -> Image.Image:
    try:
        with Image.open(path) as image:
            if image.width * image.height > MAX_PIXELS:
                raise WorkspaceError("image_too_large", "Images must be at most 40 megapixels.")
            return ImageOps.exif_transpose(image).convert("RGBA")
    except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError) as exc:
        raise WorkspaceError("invalid_image", "This image could not be read.") from exc


def image_batch(context: ExecutionContext, kind: str) -> OperationResult:
    options = context.options
    width, height, quality = options.get("width", 1200), options.get("height", 1200), options.get("quality", 80)
    if kind == "resize" and any(type(n) is not int or not 1 <= n <= 10000 for n in (width, height)):
        raise WorkspaceError("invalid_dimensions", "Choose dimensions between 1 and 10,000 pixels.")
    if kind == "compress" and (type(quality) is not int or not 10 <= quality <= 95):
        raise WorkspaceError("invalid_quality", "Choose a quality between 10 and 95.")
    original_bytes = output_bytes = 0
    with ZipFile(context.output_path, "w", ZIP_DEFLATED, compresslevel=1) as archive:
        for index, source in enumerate(context.files, 1):
            context.checkpoint()
            extension = Path(source.name).suffix.lower().lstrip(".")
            format_name = {"jpg": "JPEG", "jpeg": "JPEG", "png": "PNG", "webp": "WEBP"}.get(extension)
            if not format_name:
                raise WorkspaceError("unsupported_format", "Choose JPG, PNG or WebP images.")
            with load_image(source.path) as image:
                if kind == "resize":
                    if width * height > MAX_PIXELS:
                        raise WorkspaceError("image_too_large", "Choose a target box of at most 40 megapixels.")
                    image.thumbnail((width, height), Image.Resampling.LANCZOS)
                buffer = BytesIO()
                if format_name == "JPEG":
                    with Image.new("RGB", image.size, "white") as rgb:
                        rgb.paste(image, mask=image.getchannel("A"))
                        rgb.save(buffer, format="JPEG", quality=quality if kind == "compress" else 95, optimize=True)
                elif format_name == "PNG":
                    image.save(buffer, format="PNG", optimize=True)
                else:
                    image.save(buffer, format="WEBP", quality=quality if kind == "compress" else 95)
                data = buffer.getvalue()
                size = source.path.stat().st_size
                original_bytes += size
                if kind == "compress" and len(data) > size:
                    archive.write(source.path, f"image-{index:03}.{extension}")
                    output_bytes += size
                else:
                    archive.writestr(f"image-{index:03}.{extension}", data)
                    output_bytes += len(data)
            context.report(10 + round(80 * index / len(context.files)), f"Prepared image {index} of {len(context.files)}")
    return OperationResult("application/zip", {"files": len(context.files), "original_bytes": original_bytes,
                           "output_bytes": output_bytes})


def replace_embedded_image(context: ExecutionContext) -> OperationResult:
    pdf_files = [item for item in context.files if item.name.lower().endswith(".pdf")]
    images = [item for item in context.files if not item.name.lower().endswith(".pdf")]
    if len(pdf_files) != 1:
        raise WorkspaceError("invalid_files", "Choose one PDF.")
    with open_pdf(pdf_files[0].path) as document:
        references = {}
        for page_number in range(document.page_count):
            context.checkpoint()
            for entry in document[page_number].get_images(full=True):
                references.setdefault(entry[0], []).append(page_number)
        if context.options.get("analyze"):
            if len(references) > 100:
                raise WorkspaceError("image_limit", "Review PDFs with up to 100 embedded images.")
            items = []
            for xref, pages in references.items():
                context.checkpoint()
                extracted = document.extract_image(xref)
                if not extracted:
                    continue
                with load_image_bytes(extracted["image"]) as image:
                    image.thumbnail((120, 120))
                    buffer = BytesIO()
                    image.save(buffer, format="PNG")
                items.append({"xref": xref, "pages": [page + 1 for page in sorted(set(pages))],
                              "thumbnail": base64.b64encode(buffer.getvalue()).decode("ascii")})
            report = {"images": items}
            context.output_path.write_text(json.dumps(report), encoding="utf-8")
            return OperationResult("application/json", report)
        xref = context.options.get("xref")
        if len(images) != 1 or type(xref) is not int or xref not in references:
            raise WorkspaceError("invalid_image_selection", "Choose an embedded image and one replacement file.")
        with load_image(images[0].path) as image:
            buffer = BytesIO()
            image.save(buffer, format="PNG")
        document[references[xref][0]].replace_image(xref, stream=buffer.getvalue())
        document.save(context.output_path, garbage=3, deflate=True)
        return OperationResult("application/pdf", {"pages": document.page_count, "files": 1})


def load_image_bytes(data: bytes) -> Image.Image:
    try:
        with Image.open(BytesIO(data)) as image:
            if image.width * image.height > MAX_PIXELS:
                raise WorkspaceError("image_too_large", "An embedded image exceeds 40 megapixels.")
            return image.convert("RGBA")
    except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError) as exc:
        raise WorkspaceError("invalid_image", "An embedded image could not be previewed.") from exc
