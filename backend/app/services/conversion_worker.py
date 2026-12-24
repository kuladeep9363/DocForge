"""Isolated document conversion worker. Arguments are supplied by the execution service."""
import os
import shutil
import subprocess
import sys
from io import BytesIO
from pathlib import Path


def pdf_to_word(source: Path, output: Path) -> None:
    from pdf2docx import Converter
    converter = Converter(str(source))
    try:
        converter.convert(str(output))
    finally:
        converter.close()


def pdf_to_slides(source: Path, output: Path) -> None:
    import pymupdf
    from pptx import Presentation
    from pptx.util import Pt

    with pymupdf.open(source) as document:
        presentation = Presentation()
        first = document[0].rect
        scale = min(1, 4032 / max(first.width, first.height))
        width, height = max(72, first.width * scale), max(72, first.height * scale)
        presentation.slide_width, presentation.slide_height = Pt(width), Pt(height)
        for page in document:
            rect = page.rect
            pix = page.get_pixmap(matrix=pymupdf.Matrix(min(2, 2048 / max(rect.width, rect.height)), 
                                                       min(2, 2048 / max(rect.width, rect.height))), alpha=False)
            slide = presentation.slides.add_slide(presentation.slide_layouts[6])
            fit = min(width / rect.width, height / rect.height)
            w, h = rect.width * fit, rect.height * fit
            slide.shapes.add_picture(BytesIO(pix.tobytes("png")), Pt((width - w) / 2), Pt((height - h) / 2), Pt(w), Pt(h))
        presentation.save(str(output))


def libreoffice_path() -> str | None:
    configured = os.environ.get("DOCFORGE_LIBREOFFICE")
    if configured:
        return configured if Path(configured).is_file() else None
    for name in ("soffice.com", "soffice", "libreoffice"):
        if executable := shutil.which(name):
            return executable
    for root in (os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)")):
        if root:
            for name in ("soffice.com", "soffice.exe"):
                candidate = Path(root) / "LibreOffice" / "program" / name
                if candidate.is_file():
                    return str(candidate)
    return None


def office_to_pdf(source: Path, output: Path, kind: str) -> int:
    if renderer := libreoffice_path():
        directory = output.parent / "rendered"
        directory.mkdir()
        profile = (output.parent / "profile").resolve().as_uri()
        result = subprocess.run([renderer, f"-env:UserInstallation={profile}", "--headless", "--convert-to",
                                 "pdf", "--outdir", str(directory), str(source)],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        rendered = directory / (source.stem + ".pdf")
        if result.returncode == 0 and rendered.exists():
            shutil.copyfile(rendered, output)
            return 0
        return 1
    if os.name != "nt":
        return 2
    try:
        import pythoncom
        from win32com.client import DispatchEx
    except ImportError:
        return 2
    pythoncom.CoInitialize()
    application = document = None
    try:
        try:
            application = DispatchEx("Word.Application" if kind == "docx" else "PowerPoint.Application")
        except Exception:
            return 2
        if kind == "docx":
            document = application.Documents.Open(str(source), ReadOnly=True, AddToRecentFiles=False)
            document.ExportAsFixedFormat(str(output), 17)
        else:
            document = application.Presentations.Open(str(source), ReadOnly=True, Untitled=False, WithWindow=False)
            document.SaveAs(str(output), 32)
        return 0
    finally:
        if document is not None:
            try:
                document.Close()
            except Exception:
                pass
        if application is not None:
            try:
                count = application.Documents.Count if kind == "docx" else application.Presentations.Count
                if count == 0:
                    application.Quit()
            except Exception:
                pass
        pythoncom.CoUninitialize()


def main() -> int:
    direction, kind, source, output = sys.argv[1:]
    if kind not in ("docx", "pptx"):
        return 1
    if direction == "office-to-pdf":
        return office_to_pdf(Path(source), Path(output), kind)
    if direction != "pdf-to-office":
        return 1
    (pdf_to_word if kind == "docx" else pdf_to_slides)(Path(source), Path(output))
    return 0


if __name__ == "__main__":
    sys.exit(main())
