from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile

import pymupdf
from PIL import Image, ImageOps, UnidentifiedImageError

from app.errors import WorkspaceError
from app.services.execution.models import ExecutionContext, OperationResult
from app.services.pdf.loader import open_pdf


def images_to_pdf(context: ExecutionContext) -> OperationResult:
    with pymupdf.open() as output:
        for index, source in enumerate(context.files):
            context.checkpoint()
            try:
                with Image.open(source.path) as image:
                    if image.width * image.height > 40_000_000:
                        raise WorkspaceError("image_too_large", "Images must be at most 40 megapixels.")
                    oriented = ImageOps.exif_transpose(image).convert("RGBA")
                    normalized = Image.new("RGB", oriented.size, "white")
                    normalized.paste(oriented, mask=oriented.getchannel("A"))
                    oriented.close()
                    try:
                        buffer = BytesIO()
                        normalized.save(buffer, format="JPEG", quality=95)
                        page = output.new_page(width=normalized.width * .75, height=normalized.height * .75)
                        page.insert_image(page.rect, stream=buffer.getvalue())
                    finally:
                        normalized.close()
            except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
                raise WorkspaceError("invalid_image", f"{source.name}: This image could not be read.") from exc
            context.report(10 + round(75 * (index + 1) / len(context.files)), "Adding images")
        output.save(context.output_path, garbage=3, deflate=True)
        return OperationResult("application/pdf", {"pages": output.page_count, "files": len(context.files)})


def pdf_to_images(context: ExecutionContext, embedded: bool = False) -> OperationResult:
    format_name = context.options.get("format", "png")
    if format_name not in ("png", "jpg"):
        raise WorkspaceError("invalid_options", "Choose PNG or JPG.")
    with open_pdf(context.files[0].path) as document, ZipFile(context.output_path, "w", ZIP_DEFLATED, compresslevel=1) as archive:
        files = 0
        seen = set()
        for index in range(document.page_count):
            context.checkpoint()
            page = document.load_page(index)
            if embedded:
                for image in page.get_images(full=True):
                    xref = image[0]
                    if xref in seen:
                        continue
                    seen.add(xref)
                    data = document.extract_image(xref)
                    if data:
                        files += 1
                        archive.writestr(f"image-{files:03}.{data['ext']}", data["image"])
            else:
                scale = min(1.5, 4096 / max(page.rect.width, page.rect.height, 1))
                pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
                if format_name == "jpg":
                    with Image.frombytes("RGB", (pix.width, pix.height), pix.samples) as image:
                        buffer = BytesIO()
                        image.save(buffer, format="JPEG", quality=90)
                        data = buffer.getvalue()
                else:
                    data = pix.tobytes("png")
                files += 1
                archive.writestr(f"page-{index + 1:03}.{format_name}", data)
            if index % 10 == 0:
                context.report(10 + round(75 * (index + 1) / document.page_count), "Exporting images")
        if not files:
            raise WorkspaceError("no_images", "No embedded images were found in this PDF.")
        return OperationResult("application/zip", {"pages": document.page_count, "files": files})
