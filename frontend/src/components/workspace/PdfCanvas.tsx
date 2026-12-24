import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy as PdfDocument, RenderTask } from "pdfjs-dist";
import type { PageMetrics } from "../../lib/pdfPages";

export function PdfCanvas({ document, pageNumber, width, thumbnail = false, rotation = 0, onMetrics }: {
  document: PdfDocument;
  pageNumber: number;
  width: number;
  thumbnail?: boolean;
  rotation?: number;
  onMetrics?: (index: number, metrics: PageMetrics) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const metricsCallback = useRef(onMetrics);
  useEffect(() => { metricsCallback.current = onMetrics; }, [onMetrics]);
  useEffect(() => {
    let cancelled = false;
    let render: RenderTask | undefined;
    setFailed(false);
    async function draw() {
      try {
        const page = await document.getPage(pageNumber);
        if (cancelled || !canvas.current) return;
        const element = canvas.current;
        const base = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 });
        const [x1, y1, x2, y2] = page.view;
        metricsCallback.current?.(pageNumber - 1, { width: x2 - x1, height: y2 - y1, rotation: page.rotate });
        const scale = thumbnail ? Math.min(width / base.width, width * 1.35 / base.height) : width / base.width;
        const viewport = page.getViewport({ scale, rotation: (page.rotate + rotation) % 360 });
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16_000_000 / (viewport.width * viewport.height)));
        element.width = Math.max(1, Math.floor(viewport.width * ratio));
        element.height = Math.max(1, Math.floor(viewport.height * ratio));
        element.style.width = `${viewport.width}px`;
        element.style.height = `${viewport.height}px`;
        render = page.render({ canvas: element, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
        await render.promise;
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void draw();
    return () => { cancelled = true; render?.cancel(); };
  }, [document, pageNumber, width, thumbnail, rotation]);
  return failed ? <span className="preview-message">Page unavailable</span>
    : <canvas key={`${pageNumber}-${width}-${rotation}`} ref={canvas} role="img" aria-label={`PDF page ${pageNumber}`}/>;
}

