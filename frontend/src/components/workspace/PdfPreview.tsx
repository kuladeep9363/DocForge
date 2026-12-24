import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PageSelection } from "../../lib/pdfPages";
import type { DraftPage } from "../../lib/pageOperations";

const PageWorkspace = lazy(() => import("./PageWorkspace").then(module => ({ default: module.PageWorkspace })));

GlobalWorkerOptions.workerSrc = workerUrl;

type Info = { pageCount?: number; previewError?: string };

export default function PdfPreview({ file, onInfo, editable = true, reorderOnly = false, previewRotation = 0, suggestedSelection, onSelectionChange, onPagesChange }: {
  file: File; onInfo: (info: Info) => void; editable?: boolean; reorderOnly?: boolean;
  previewRotation?: number;
  suggestedSelection?: readonly number[];
  onSelectionChange?: (selection: PageSelection) => void; onPagesChange?: (pages: readonly DraftPage[]) => void;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState("");
  const infoCallback = useRef(onInfo);
  useEffect(() => { infoCallback.current = onInfo; }, [onInfo]);

  useEffect(() => {
    setDocument(null);
    setError("");
    const url = URL.createObjectURL(file);
    const loading = getDocument({ url });
    let cancelled = false;
    loading.promise.then(pdf => {
      if (cancelled) return;
      setDocument(pdf);
      infoCallback.current({ pageCount: pdf.numPages, previewError: undefined });
    }).catch((reason: unknown) => {
      if (cancelled) return;
      const message = reason instanceof Error && reason.name === "PasswordException"
        ? "This PDF requires a password and cannot be previewed here."
        : "This PDF could not be previewed. It may be damaged or unsupported.";
      setError(message);
      infoCallback.current({ previewError: message });
    });
    return () => {
      cancelled = true;
      void loading.destroy().catch(() => {});
      URL.revokeObjectURL(url);
    };
  }, [file]);

  if (error) return <p className="preview-message file-error" role="alert">{error}</p>;
  if (!document) return <p className="preview-message">Loading PDF preview…</p>;
  return <Suspense fallback={<p className="preview-message">Loading page workspace…</p>}>
    <PageWorkspace document={document} editable={editable} reorderOnly={reorderOnly} previewRotation={previewRotation} suggestedSelection={suggestedSelection}
      onSelectionChange={onSelectionChange} onDraftChange={onPagesChange}/>
  </Suspense>;
}
