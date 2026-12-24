import { lazy, Suspense, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, FileText, FolderOpen, Layers } from "lucide-react";
import type { Tool } from "../../lib/tools";
import { useWorkspaceFiles } from "../../hooks/useWorkspaceFiles";
import { DropZone } from "../upload/DropZone";
import { FilePicker } from "../upload/FilePicker";
import { FileList } from "../upload/FileList";
import { DownloadPanel, ExecutionSummary, ExecutionToolbar, ProgressPanel } from "./ExecutionPanels";
import { useToolExecution } from "../../hooks/useToolExecution";
import { PageToolWorkspace, pageToolIds } from "./PageToolWorkspace";
import { ReviewWorkspace, reviewToolIds } from "./ReviewWorkspace";
import { ImagePreview } from "./ImagePreview";
import { TransformWorkspace, transformToolIds, ReplaceImageWorkspace } from "./TransformWorkspace";

const PdfPreview = lazy(() => import("./PdfPreview"));

export function ToolWorkspace({ tool }: { tool: Tool }) {
  if (["pdf-images", "pdf-word", "pdf-powerpoint"].includes(tool.id) && tool.executable) return <ConversionWorkspace tool={tool}/>;
  if (tool.executable && tool.id === "replace-images") return <ReplaceImageWorkspace key={tool.id} tool={tool}/>;
  if (tool.executable && transformToolIds.has(tool.id)) return <TransformWorkspace key={tool.id} tool={tool}/>;
  if (tool.executable && reviewToolIds.has(tool.id)) return <ReviewWorkspace key={tool.id} tool={tool}/>;
  if (tool.executable && pageToolIds.has(tool.id)) return <PageToolWorkspace key={tool.id} tool={tool}/>;
  if (tool.executable && ["merge-pdf", "semester-merger", "assignment-binder"].includes(tool.id))
    return <StandardToolWorkspace key={tool.id} tool={tool}/>;
  return <div className="container tool-workspace merge-workspace">
    <header className="merge-heading"><Link className="text-link" to="/tools"><ArrowLeft size={15}/> All tools</Link>
      <h1>{tool.name}</h1><p>{tool.description}</p></header>
    <section className="merge-surface planned-tool"><h2>Coming soon</h2>
      <p>This tool is not available yet.</p><Link className="text-link" to="/tools">Browse available tools</Link></section>
  </div>;
}

function ConversionWorkspace({ tool }: { tool: Tool }) {
  const [params, setParams] = useSearchParams();
  const reverse = params.get("direction") === "to-pdf" || params.get("direction") === "images-to-pdf";
  const office = tool.id === "pdf-word" ? "docx" : tool.id === "pdf-powerpoint" ? "pptx" : null;
  const label = office ? office.toUpperCase() : "images";
  const pdfTool = useMemo(() => ({ ...tool, selection: "single" as const, supportedInput: ["pdf"],
    defaultOutputName: office ? `converted.${office}` : "pdf-pages.zip" }), [tool, office]);
  const imageTool = useMemo(() => ({ ...tool, selection: "multiple" as const, supportedInput: ["jpg", "jpeg", "png", "webp"],
    defaultOutputName: "images.pdf", minFiles: 1 }), [tool]);
  const officeTool = useMemo(() => ({ ...tool, selection: "single" as const, supportedInput: [office || "docx"],
    defaultOutputName: "converted.pdf" }), [tool, office]);
  const control = <div className="conversion-direction" role="group" aria-label="Conversion direction">
    <button type="button" className={!reverse ? "button button-primary" : "button button-secondary"}
      aria-pressed={!reverse} onClick={() => setParams({ direction: "to-format" })}>PDF to {label}</button>
    <button type="button" className={reverse ? "button button-primary" : "button button-secondary"}
      aria-pressed={reverse} onClick={() => setParams({ direction: "to-pdf" })}>{label} to PDF</button>
  </div>;
  return !reverse ? <PageToolWorkspace key="to-format" tool={pdfTool} directionControl={control}/>
    : office ? <TransformWorkspace key="to-pdf" tool={officeTool} directionControl={control} officeConversion/>
    : <StandardToolWorkspace key="to-pdf" tool={imageTool} directionControl={control}/>;
}

function StandardToolWorkspace({ tool, directionControl }: { tool: Tool; directionControl?: ReactNode }) {
  const state = useWorkspaceFiles(tool);
  const execution = useToolExecution(tool.id, state.files.map(item => item.id).join(","));
  const [outputName, setOutputName] = useState(tool.defaultOutputName || "document.pdf");
  const picker = useRef<HTMLInputElement>(null);
  const folderPicker = useRef<HTMLInputElement>(null);
  const replacement = useRef<string | undefined>(undefined);
  const current = state.files.find(item => item.id === state.selected) ?? state.files[0];
  const busy = execution.phase === "sending" || execution.phase === "running";
  const ready = state.files.length >= (tool.minFiles || 1) && state.files.every(item => item.phase === "ready");
  const totalPages = state.files.every(item => item.pageCount !== undefined)
    ? state.files.reduce((sum, item) => sum + (item.pageCount || 0), 0) : undefined;
  const folderSupported = "webkitdirectory" in document.createElement("input");
  function browse(id?: string) {
    replacement.current = id;
    picker.current?.click();
  }
  if (["merge-pdf", "semester-merger", "assignment-binder", "pdf-images"].includes(tool.id) && tool.executable) {
    const images = tool.id === "pdf-images";
    return <div className="container tool-workspace merge-workspace">
      <header className="merge-heading">
        <Link className="text-link" to="/tools"><ArrowLeft size={15}/> All tools</Link>
        <h1>{tool.name}</h1>
        <p>{images ? "Arrange your images into a single PDF." : tool.id === "semester-merger" ? "Combine your unit notes in semester order." :
          tool.id === "assignment-binder" ? "Arrange your cover, certificate, assignment and appendix in order." :
          "Combine your PDFs in the order you want."}</p>
      </header>
      {directionControl}
      <FilePicker inputRef={picker} accept={tool.supportedInput.map(type => "." + type).join(",")} multiple onFiles={files => {
        state.addFiles(files, replacement.current); replacement.current = undefined;
      }}/>
      {folderSupported && <FilePicker inputRef={folderPicker} accept={tool.supportedInput.map(type => "." + type).join(",")} multiple folder onFiles={files => state.addFiles(files)}/>}
      <div className="merge-columns">
        <section className="merge-files merge-surface" aria-label="PDF files">
          <div className="merge-section-heading"><div><h2>{images ? "Image files" : "PDF files"}</h2>
            <p>{state.files.length ? "Drag files to change their order." : images ? "Add images to get started." : "Add at least two PDFs to get started."}</p></div>
            {state.files.length > 0 && <span className="merge-count">{state.files.length} files</span>}
          </div>
          {state.issues.length > 0 && <div className="validation-issues" role="alert">{state.issues.map((issue, index) => <p key={index}>{issue}</p>)}</div>}
          {state.files.length > 0 && <FileList files={state.files} selected={current?.id ?? null}
            onSelect={state.setSelected} onRemove={state.remove} onReplace={browse} onReorder={state.reorder} locked={busy}/>}
          <DropZone onBrowse={() => browse()} onFiles={files => state.addFiles(files)} formats={tool.supportedInput}
            multiple compact={state.files.length > 0} disabled={busy}/>
          {folderSupported && <button className="text-link folder-picker-button" disabled={busy} onClick={() => folderPicker.current?.click()}>
            <FolderOpen size={16}/> Choose a folder
          </button>}
          {current && <a className="merge-preview-link" href="#merge-preview"><ArrowDown size={14}/> Preview files below</a>}
        </section>
        <aside className="merge-settings merge-surface" aria-label="Merge settings">
          <div className="merge-settings-icon"><Layers size={20}/></div>
          <h2>{tool.name}</h2>
          <p className="merge-settings-description">Create one PDF from your selected files.</p>
          <ExecutionToolbar name={outputName} onNameChange={name => { setOutputName(name); execution.reset(); }}
            busy={busy} disabled={!ready || !outputName.trim()} label={images ? "Convert to PDF" : tool.name}
            onRun={() => void execution.run(state.files, { output_name: outputName, ...(images ? { direction: "images-to-pdf" } : {}) })}/>
          <ExecutionSummary files={state.files.length} pages={totalPages}/>
          {!ready && <p className="merge-hint">{state.files.length < (tool.minFiles || 1) ? (images ? "Add an image to continue." : "Add at least two PDFs to merge.") : "Waiting for all files to validate."}</p>}
          {execution.phase !== "complete" && <ProgressPanel state={execution}/>}
          <DownloadPanel result={execution.result} onReset={execution.reset}/>
          <p className="merge-privacy">Files are processed temporarily and removed after the operation.</p>
        </aside>
      </div>
      {current && <section id="merge-preview" className="merge-preview merge-surface">
        <div className="merge-section-heading"><div><h2><FileText size={18}/> {images ? "Image preview" : "PDF preview"}</h2>
          <p>{current.file.name}</p></div></div>
        {current.phase !== "ready" ? <p className="preview-message">Preview is available after validation.</p>
          : images ? <ImagePreview file={current.file}/> : <Suspense fallback={<p className="preview-message">Loading preview…</p>}>
            <PdfPreview key={current.id} file={current.file} editable={false} onInfo={info => state.setPreviewInfo(current.id, info)}/>
          </Suspense>}
      </section>}
    </div>;
  }
  return null;
}
