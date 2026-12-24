import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, FolderOpen, Layers } from "lucide-react";
import type { Tool } from "../../lib/tools";
import { useWorkspaceFiles } from "../../hooks/useWorkspaceFiles";
import { useToolExecution } from "../../hooks/useToolExecution";
import { DropZone } from "../upload/DropZone";
import { FilePicker } from "../upload/FilePicker";
import { FileList } from "../upload/FileList";
import { DownloadPanel, ExecutionToolbar, ProgressPanel } from "./ExecutionPanels";
import { ImagePreview } from "./ImagePreview";

const PdfPreview = lazy(() => import("./PdfPreview"));
export const transformToolIds = new Set(["resize-images", "compress-images", "batch"]);
const batchActions = [
  ["compress-pdf", "Compress PDF"], ["reverse-pages", "Reverse pages"],
  ["odd-pages", "Extract odd pages"], ["even-pages", "Extract even pages"], ["flatten-pdf", "Flatten PDF"]
];

function Heading({ tool, description }: { tool: Tool; description: string }) {
  return <header className="merge-heading"><Link className="text-link" to="/tools"><ArrowLeft size={15}/> All tools</Link>
    <h1>{tool.name}</h1><p>{description}</p></header>;
}

export function TransformWorkspace({ tool, directionControl, officeConversion = false }: {
  tool: Tool; directionControl?: ReactNode; officeConversion?: boolean;
}) {
  const files = useWorkspaceFiles(tool);
  const picker = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const replacement = useRef<string | undefined>(undefined);
  const [name, setName] = useState(tool.defaultOutputName || "result.zip");
  const [width, setWidth] = useState("1200");
  const [height, setHeight] = useState("1200");
  const [quality, setQuality] = useState(80);
  const [action, setAction] = useState("compress-pdf");
  const isBatch = tool.id === "batch";
  const isImage = ["resize-images", "compress-images"].includes(tool.id);
  const isResize = tool.id === "resize-images";
  const multiple = tool.selection === "multiple";
  const current = files.files.find(item => item.id === files.selected) || files.files[0];
  const options = officeConversion ? { direction: "office-to-pdf" } : isBatch ? { tool: action } : isResize ? { width: Number(width), height: Number(height) }
    : tool.id === "compress-images" ? { quality } : {};
  const execution = useToolExecution(tool.id, JSON.stringify([files.files.map(item => item.id), options, name]));
  const busy = execution.phase === "sending" || execution.phase === "running";
  const validSize = [width, height].every(value => /^\d+$/.test(value) && +value >= 1 && +value <= 10000)
    && +width * +height <= 40000000;
  const ready = files.files.length > 0 && files.files.every(item => item.phase === "ready") &&
    (!isResize || validSize);
  const accept = tool.supportedInput.map(ext => "." + ext).join(",");
  const folderSupported = multiple && "webkitdirectory" in document.createElement("input");
  function browse(id?: string) { replacement.current = id; picker.current?.click(); }
  const description = isBatch ? "Apply one action to several PDFs and download the results together."
    : isImage ? (isResize ? "Fit your images within a chosen size." : "Reduce image sizes and download them together.")
    : officeConversion ? "Convert your document to PDF." : "Choose images to continue.";
  return <div className="container tool-workspace merge-workspace page-tool-workspace">
    <Heading tool={tool} description={description}/>
    {directionControl}
    <FilePicker inputRef={picker} accept={accept} multiple={multiple} onFiles={incoming => {
      files.addFiles(incoming, replacement.current); replacement.current = undefined;
    }}/>
    {folderSupported && <FilePicker inputRef={folder} accept={accept} multiple folder onFiles={incoming => files.addFiles(incoming)}/>}
    <div className="merge-columns">
      <section className="merge-files merge-surface">
        <div className="merge-section-heading"><div><h2>{isBatch ? "PDF files" : isImage ? "Image files" : "Document"}</h2>
          <p>{multiple ? "Add files to continue." : "Choose a file to convert."}</p></div></div>
        {files.issues.length > 0 && <div className="validation-issues" role="alert">{files.issues.map((issue, i) => <p key={i}>{issue}</p>)}</div>}
        {current && <FileList files={files.files} selected={current.id} onSelect={files.setSelected}
          onRemove={files.remove} onReplace={browse} locked={busy}/>}
        <DropZone onBrowse={() => browse()} onFiles={incoming => files.addFiles(incoming)}
          formats={tool.supportedInput} multiple={multiple} compact={!!current} disabled={busy}/>
        {folderSupported && <button className="text-link folder-picker-button" disabled={busy} onClick={() => folder.current?.click()}>
          <FolderOpen size={16}/> Choose a folder</button>}
        {current && (isImage || isBatch) && <a className="merge-preview-link" href="#transform-preview"><ArrowDown size={14}/> Preview below</a>}
      </section>
      <aside className="merge-settings merge-surface">
        <div className="merge-settings-icon"><Layers size={20}/></div><h2>{tool.name}</h2>
        <div className="page-tool-settings">
          {isBatch && <label>Apply to each PDF<select value={action} disabled={busy} onChange={e => setAction(e.target.value)}>
            {batchActions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
          {isResize && <>
            <label>Maximum width (px)<input type="number" min="1" max="10000" value={width} disabled={busy} onChange={e => setWidth(e.target.value)}/></label>
            <label>Maximum height (px)<input type="number" min="1" max="10000" value={height} disabled={busy} onChange={e => setHeight(e.target.value)}/></label>
            <small>Aspect ratio is preserved. Smaller images are not enlarged.</small>
            {!validSize && <p className="file-error">Use dimensions up to 10,000 px and 40 megapixels.</p>}
          </>}
          {tool.id === "compress-images" && <label>JPG / WebP quality · {quality}
            <input type="range" min="10" max="95" value={quality} disabled={busy} onChange={e => setQuality(+e.target.value)}/>
            <small>PNG files are optimized without changing image quality.</small></label>}
        </div>
        <ExecutionToolbar name={name} onNameChange={setName} busy={busy} disabled={!ready || !name.trim()}
          label={officeConversion ? "Convert to PDF" : isBatch ? "Process PDFs" : tool.name}
          onRun={() => void execution.run(files.files, { ...options, output_name: name })}/>
        {execution.phase !== "complete" && <ProgressPanel state={execution}/>}
        <DownloadPanel result={execution.result} onReset={execution.reset}/>
        {execution.result?.summary.batch_results && <ul className="batch-results">
          {execution.result.summary.batch_results.map(item => <li key={item.file}>{item.file} · {item.status}
            {item.message && <small>{item.message}</small>}</li>)}</ul>}
      </aside>
    </div>
    {current && (isImage || isBatch) && <section id="transform-preview" className="merge-preview merge-surface">
      <div className="merge-section-heading"><div><h2>Preview</h2><p>{current.file.name}</p></div></div>
      {current.phase !== "ready" ? <p className="preview-message">Preview is available after validation.</p>
        : isImage ? <ImagePreview file={current.file}/> : <Suspense fallback={<p className="preview-message">Loading preview…</p>}>
          <PdfPreview key={current.id} file={current.file} editable={false} onInfo={info => files.setPreviewInfo(current.id, info)}/>
        </Suspense>}
    </section>}
  </div>;
}

export function ReplaceImageWorkspace({ tool }: { tool: Tool }) {
  const pdfTool = useMemo(() => ({ ...tool, selection: "single" as const, supportedInput: ["pdf"] }), [tool]);
  const imageTool = useMemo(() => ({ ...tool, selection: "single" as const, supportedInput: ["jpg", "jpeg", "png", "webp"] }), [tool]);
  const pdf = useWorkspaceFiles(pdfTool);
  const image = useWorkspaceFiles(imageTool);
  const pdfPicker = useRef<HTMLInputElement>(null);
  const imagePicker = useRef<HTMLInputElement>(null);
  const source = pdf.files[0], replacement = image.files[0];
  const [xref, setXref] = useState<number>();
  useEffect(() => { setXref(undefined); }, [source?.id]);
  const [name, setName] = useState("updated.pdf");
  const scan = useToolExecution(tool.id, source?.id || "");
  const result = useToolExecution(tool.id, JSON.stringify([source?.id, replacement?.id, xref, name]));
  const busy = [scan.phase, result.phase].some(phase => phase === "sending" || phase === "running");
  const images = scan.result?.summary.images;
  return <div className="container tool-workspace merge-workspace page-tool-workspace">
    <Heading tool={tool} description="Choose an embedded image and the file to replace it with."/>
    <FilePicker inputRef={pdfPicker} accept=".pdf" multiple={false} onFiles={incoming => pdf.addFiles(incoming)}/>
    <FilePicker inputRef={imagePicker} accept=".jpg,.jpeg,.png,.webp" multiple={false} onFiles={incoming => image.addFiles(incoming)}/>
    <div className="merge-columns">
      <section className="merge-files merge-surface">
        <div className="merge-section-heading"><div><h2>Source PDF</h2><p>Find the images embedded in your document.</p></div></div>
        {[...pdf.issues, ...image.issues].map((issue, i) => <p key={i} className="file-error" role="alert">{issue}</p>)}
        {source && <FileList files={[source]} selected={source.id} onSelect={pdf.setSelected}
          onRemove={pdf.remove} onReplace={() => pdfPicker.current?.click()} locked={busy}/>}
        <DropZone onBrowse={() => pdfPicker.current?.click()} onFiles={pdf.addFiles} formats={["pdf"]} multiple={false} compact={!!source} disabled={busy}/>
        <button className="button button-secondary" disabled={source?.phase !== "ready" || busy}
          onClick={() => { setXref(undefined); result.reset(); if (source) void scan.run([source], { analyze: true }, false); }}>
          {images ? "Find images again" : "Find embedded images"}</button>
        {scan.phase !== "complete" && <ProgressPanel state={scan}/>}
        {images && (images.length ? <div className="embedded-image-grid">{images.map(item =>
          <button key={item.xref} className={xref === item.xref ? "selected" : ""} aria-pressed={xref === item.xref}
            onClick={() => setXref(item.xref)} disabled={busy}>
            <img src={`data:image/png;base64,${item.thumbnail}`} alt=""/>
            <span>Page {item.pages.join(", ")}</span></button>)}</div> : <p className="merge-hint">No embedded images found.</p>)}
        <div className="merge-section-heading"><div><h2>Replacement image</h2><p>All occurrences of the selected image will be replaced.</p></div></div>
        {replacement && <FileList files={[replacement]} selected={replacement.id} onSelect={image.setSelected}
          onRemove={image.remove} onReplace={() => imagePicker.current?.click()} locked={busy}/>}
        <DropZone onBrowse={() => imagePicker.current?.click()} onFiles={image.addFiles}
          formats={imageTool.supportedInput} multiple={false} compact={!!replacement} disabled={busy}/>
      </section>
      <aside className="merge-settings merge-surface"><div className="merge-settings-icon"><Layers size={20}/></div><h2>Replace images</h2>
        <ExecutionToolbar name={name} onNameChange={setName} busy={busy}
          disabled={!source || !replacement || source.phase !== "ready" || replacement.phase !== "ready" ||
            !images?.some(item => item.xref === xref) || !name.trim()}
          label="Replace image" onRun={() => { if (source && replacement) void result.run([source, replacement], { xref, output_name: name }); }}/>
        {result.phase !== "complete" && <ProgressPanel state={result}/>}
        <DownloadPanel result={result.result} onReset={result.reset}/>
      </aside>
    </div>
  </div>;
}
