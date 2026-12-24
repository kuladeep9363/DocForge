import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, FileText, Layers } from "lucide-react";
import type { Tool } from "../../lib/tools";
import type { PageSelection } from "../../lib/pdfPages";
import type { DraftPage } from "../../lib/pageOperations";
import { splitRangeGroups } from "../../lib/pageToolOptions";
import { formatBytes } from "../../lib/fileValidation";
import { useWorkspaceFiles } from "../../hooks/useWorkspaceFiles";
import { useToolExecution } from "../../hooks/useToolExecution";
import { DropZone } from "../upload/DropZone";
import { FilePicker } from "../upload/FilePicker";
import { FileList } from "../upload/FileList";
import { DownloadPanel, ExecutionToolbar, ProgressPanel } from "./ExecutionPanels";

const PdfPreview = lazy(() => import("./PdfPreview"));
export const pageToolIds = new Set(["split-pdf", "delete-pages", "extract-pages", "rotate-pages",
  "reorder-pages", "duplicate-pages", "insert-blank", "pdf-editor", "reverse-pages", "odd-pages", "even-pages",
  "compress-pdf", "watermark", "header-footer", "page-numbers", "metadata", "smart-extractor", "pdf-images", "extract-images", "flatten-pdf", "pdf-word", "pdf-powerpoint"]);

const instructions: Record<string, string> = {
  "split-pdf": "Choose how to divide your PDF into smaller files.",
  "delete-pages": "Select the pages you want to remove.",
  "extract-pages": "Select the pages to save in a new PDF.",
  "rotate-pages": "Select pages and choose a rotation.",
  "reorder-pages": "Drag page handles in the preview to arrange your PDF.",
  "duplicate-pages": "Select pages to copy directly after the originals.",
  "insert-blank": "Choose where to add blank pages.",
  "pdf-editor": "Arrange, rotate, copy or remove pages in your PDF.",
  "reverse-pages": "Reverse the order of every page in your PDF.",
  "odd-pages": "Save pages 1, 3, 5 and so on in a new PDF.",
  "even-pages": "Save pages 2, 4, 6 and so on in a new PDF.",
  "compress-pdf": "Optimize your PDF without reducing image quality.",
  "watermark": "Add a subtle text watermark to every page.",
  "header-footer": "Add text to the top or bottom of every page.",
  "page-numbers": "Add page numbers to the bottom of every page.",
  "metadata": "Inspect the properties saved inside your PDF.",
  "smart-extractor": "Enter page ranges to collect them in one PDF.",
  "pdf-images": "Export each PDF page as an image.",
  "pdf-word": "Convert PDF text and layout into an editable Word document.",
  "pdf-powerpoint": "Convert each PDF page into a slide image.",
  "extract-images": "Save the images embedded in your PDF.",
  "flatten-pdf": "Make form fields and annotations part of the page content.",
};

export function PageToolWorkspace({ tool, directionControl }: { tool: Tool; directionControl?: ReactNode }) {
  const state = useWorkspaceFiles(tool);
  const picker = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(tool.defaultOutputName || "document.pdf");
  const [selected, setSelected] = useState<number[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [draft, setDraft] = useState<readonly DraftPage[]>([]);
  const [degrees, setDegrees] = useState(90);
  const [mode, setMode] = useState<"every" | "ranges">("every");
  const [size, setSize] = useState("1");
  const [ranges, setRanges] = useState("");
  const [after, setAfter] = useState("0");
  const [blankCount, setBlankCount] = useState("1");
  const [text, setText] = useState("");
  const [footer, setFooter] = useState("");
  const [start, setStart] = useState("1");
  const [level, setLevel] = useState("balanced");
  const [imageFormat, setImageFormat] = useState("png");
  const current = state.files[0];
  useEffect(() => { setSelected([]); setOrder([]); setDraft([]); setAfter("0"); }, [current?.id]);
  const count = current?.pageCount || 0;
  const isSplit = tool.id === "split-pdf";
  const isReorder = tool.id === "reorder-pages";
  const isInsert = tool.id === "insert-blank";
  const isRotate = tool.id === "rotate-pages";
  const isEditor = tool.id === "pdf-editor";
  const automatic = ["reverse-pages", "odd-pages", "even-pages", "smart-extractor", "compress-pdf", "watermark",
    "header-footer", "page-numbers", "metadata", "pdf-images", "extract-images", "flatten-pdf", "pdf-word", "pdf-powerpoint"].includes(tool.id);
  const needsSelection = !isSplit && !isReorder && !isInsert && !isEditor && !automatic;
  const positive = (value: string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
  let problem = "";
  let outputFiles: number | undefined;
  if (isSplit && count) {
    if (mode === "every") {
      if (!positive(size)) problem = "Enter a positive page count.";
      else if ((outputFiles = Math.ceil(count / Number(size))) > 1000) problem = "Choose no more than 1,000 files.";
    } else {
      try { outputFiles = splitRangeGroups(ranges, count).length; }
      catch (error) { problem = (error as Error).message; }
    }
  }
  if (isInsert && count && (!positive(blankCount) || Number(blankCount) > 100 ||
      !/^\d+$/.test(after) || Number(after) > count)) problem = "Choose a valid position and 1–100 blank pages.";
  if (tool.id === "delete-pages" && count && selected.length === count) problem = "Keep at least one page in the PDF.";
  if (tool.id === "even-pages" && count === 1) problem = "This PDF has no even-numbered pages.";
  if (isEditor && draft.length > 10000) problem = "Save no more than 10,000 pages at a time.";
  if (tool.id === "watermark" && !text.trim()) problem = "Enter watermark text.";
  if (tool.id === "header-footer" && !text.trim() && !footer.trim()) problem = "Enter a header or footer.";
  if (["watermark", "header-footer"].includes(tool.id) && /[^\x20-\x7e]/.test(text + footer))
    problem = "Use basic English letters, numbers and punctuation.";
  if (tool.id === "page-numbers" && (!positive(start) || Number(start) > 999999)) problem = "Enter a starting number between 1 and 999999.";
  if (tool.id === "smart-extractor" && count) {
    try {
      if (splitRangeGroups(ranges, count).length !== 1) problem = "Separate ranges with commas.";
    } catch (error) { problem = (error as Error).message; }
  }
  const options = isSplit ? { mode, size: Number(size), ranges } :
    isInsert ? { after: Number(after), count: Number(blankCount) } :
    isReorder ? { order } : isEditor ? { pages: draft.map(({ sourceIndex, rotation }) => ({ sourceIndex, rotation })) } :
    tool.id === "compress-pdf" ? { level } :
    tool.id === "watermark" ? { text } :
    tool.id === "header-footer" ? { text, footer } :
    tool.id === "page-numbers" ? { start: Number(start) } :
    tool.id === "smart-extractor" ? { ranges } :
    tool.id === "pdf-images" ? { format: imageFormat } :
    automatic ? {} : { indices: selected, ...(isRotate ? { degrees } : {}) };
  const execution = useToolExecution(tool.id, `${current?.id || ""}:${JSON.stringify(options)}:${name}`);
  const busy = execution.phase === "sending" || execution.phase === "running";
  const ready = current?.phase === "ready" && count > 0 && !problem && !!name.trim() &&
    (!needsSelection || selected.length > 0) && (!isReorder || order.length === count) && (!isEditor || draft.length > 0);
  function selectionChanged(value: PageSelection) { setSelected([...value.selected].sort((a, b) => a - b)); }
  function pagesChanged(pages: readonly DraftPage[]) {
    if (isEditor) setDraft(pages);
    else setOrder(pages.map(page => page.sourceIndex));
  }
  return <div className="container tool-workspace merge-workspace page-tool-workspace">
    <header className="merge-heading">
      <Link className="text-link" to="/tools"><ArrowLeft size={15}/> All tools</Link>
      <h1>{tool.name}</h1><p>{instructions[tool.id]}</p>
      {directionControl}
    </header>
    <FilePicker inputRef={picker} accept=".pdf" multiple={false} onFiles={files => state.addFiles(files)}/>
    <div className="merge-columns">
      <section className="merge-files merge-surface">
        <div className="merge-section-heading"><div><h2>PDF file</h2><p>Upload a document to continue.</p></div></div>
        {state.issues.length > 0 && <div className="validation-issues" role="alert">{state.issues.map((issue, i) => <p key={i}>{issue}</p>)}</div>}
        {current && <FileList files={state.files} selected={current.id} onSelect={state.setSelected}
          onRemove={state.remove} onReplace={() => picker.current?.click()} locked={busy}/>}
        <DropZone onBrowse={() => picker.current?.click()} onFiles={files => state.addFiles(files)}
          formats={tool.supportedInput} multiple={false} compact={!!current} disabled={busy}/>
        {current && <a className="merge-preview-link" href="#page-tool-preview"><ArrowDown size={14}/> Preview pages below</a>}
      </section>
      <aside className="merge-settings merge-surface" aria-label={`${tool.name} settings`}>
        <div className="merge-settings-icon"><Layers size={20}/></div><h2>{tool.name}</h2>
        <div className="page-tool-settings">
          {tool.id === "pdf-images" && <label>Image format<select value={imageFormat} disabled={busy} onChange={event => setImageFormat(event.target.value)}>
            <option value="png">PNG</option><option value="jpg">JPG</option>
          </select></label>}
          {tool.id === "pdf-powerpoint" && <p className="merge-hint">Each page becomes an image on a slide. Text inside the image is not editable.</p>}
          {tool.id === "pdf-word" && <p className="merge-hint">Complex layouts may shift. Scanned pages may need OCR before conversion.</p>}
          {tool.id === "extract-images" && <p className="merge-hint">Embedded images keep their original formats.</p>}
          {tool.id === "flatten-pdf" && <p className="merge-hint">Form fields and annotations become non-editable. Digital signatures may be affected.</p>}
          {tool.id === "smart-extractor" && <label>Page ranges<input placeholder="31-48,112-140,201-225" value={ranges} disabled={busy}
            onChange={event => setRanges(event.target.value)}/><small>Separate ranges with commas. Pages are kept in the order entered.</small></label>}
          {tool.id === "compress-pdf" && <label>Compression level<select value={level} disabled={busy} onChange={event => setLevel(event.target.value)}>
            <option value="fast">Fast</option><option value="balanced">Balanced</option><option value="compact">Maximum optimization</option>
          </select><small>All levels preserve image quality.</small></label>}
          {(tool.id === "watermark" || tool.id === "header-footer") && <label>{tool.id === "watermark" ? "Watermark text" : "Header"}
            <input maxLength={120} value={text} disabled={busy} onChange={event => setText(event.target.value)}/></label>}
          {tool.id === "header-footer" && <label>Footer<input maxLength={120} value={footer} disabled={busy} onChange={event => setFooter(event.target.value)}/></label>}
          {tool.id === "page-numbers" && <label>Start numbering at<input type="number" min="1" max="999999" value={start} disabled={busy} onChange={event => setStart(event.target.value)}/></label>}
          {isSplit && <>
            <label>Split by<select value={mode} disabled={busy} onChange={event => setMode(event.target.value as "every" | "ranges")}>
              <option value="every">Pages per file</option><option value="ranges">Page ranges</option>
            </select></label>
            {mode === "every" ? <label>Pages per file<input type="number" min="1" value={size} disabled={busy} onChange={event => setSize(event.target.value)}/></label>
              : <label>Page ranges<input placeholder="1-3;4-6" value={ranges} disabled={busy} onChange={event => setRanges(event.target.value)}/>
                <small>Separate output files with a semicolon.</small></label>}
            {outputFiles !== undefined && <p className="merge-hint">{outputFiles} PDFs in a ZIP file</p>}
          </>}
          {isRotate && <label>Rotate selected pages<select value={degrees} disabled={busy} onChange={event => setDegrees(Number(event.target.value))}>
            <option value={90}>90° right</option><option value={-90}>90° left</option><option value={180}>180°</option>
          </select></label>}
          {isInsert && <>
            <label>Insert after page<input type="number" min="0" max={count} value={after} disabled={busy} onChange={event => setAfter(event.target.value)}/>
              <small>Use 0 to insert at the beginning.</small></label>
            <label>Blank pages<input type="number" min="1" max="100" value={blankCount} disabled={busy} onChange={event => setBlankCount(event.target.value)}/></label>
          </>}
          {needsSelection && <p className="merge-hint">{selected.length} pages selected. Select thumbnails below.</p>}
          {isReorder && <p className="merge-hint">Arrange pages using the handles below.</p>}
          {isEditor && <p className="merge-hint">{draft.length} pages in your edited PDF.</p>}
          {problem && <p className="file-error" role="alert">{problem}</p>}
        </div>
        <ExecutionToolbar name={name} onNameChange={setName} busy={busy} disabled={!ready}
          label={tool.id === "pdf-images" ? "Convert to images" : tool.id === "pdf-word" ? "Convert to DOCX" :
            tool.id === "pdf-powerpoint" ? "Convert to PPTX" : tool.name}
          onRun={() => void execution.run(state.files, { ...options, output_name: name })}/>
        {execution.phase !== "complete" && <ProgressPanel state={execution}/>}
        <DownloadPanel result={execution.result} onReset={execution.reset}/>
        {execution.result?.summary.metadata && <dl className="metadata-details">
          {Object.entries(execution.result.summary.metadata).map(([key, value]) => value !== "" && <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}
        </dl>}
        {execution.result?.summary.original_bytes !== undefined && <p className="merge-hint">
          {formatBytes(execution.result.summary.original_bytes)} → {formatBytes(execution.result.summary.output_bytes ?? execution.result.size)}
        </p>}
      </aside>
    </div>
    {current && <section id="page-tool-preview" className="merge-preview merge-surface" inert={busy}>
      <div className="merge-section-heading"><div><h2><FileText size={18}/> PDF pages</h2><p>{current.file.name}</p></div></div>
      {current.phase !== "ready" ? <p className="preview-message">Preview is available after validation.</p>
        : <Suspense fallback={<p className="preview-message">Loading preview…</p>}>
          <PdfPreview key={current.id} file={current.file} editable={isEditor} reorderOnly={isReorder}
            previewRotation={isRotate ? degrees : 0} onSelectionChange={needsSelection ? selectionChanged : undefined}
            onPagesChange={isReorder || isEditor ? pagesChanged : undefined} onInfo={info => state.setPreviewInfo(current.id, info)}/>
        </Suspense>}
    </section>}
  </div>;
}
