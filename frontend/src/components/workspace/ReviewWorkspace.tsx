import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, FileText, Layers } from "lucide-react";
import type { Tool } from "../../lib/tools";
import type { PageSelection } from "../../lib/pdfPages";
import { useWorkspaceFiles } from "../../hooks/useWorkspaceFiles";
import { useToolExecution } from "../../hooks/useToolExecution";
import { DropZone } from "../upload/DropZone";
import { FilePicker } from "../upload/FilePicker";
import { FileList } from "../upload/FileList";
import { DownloadPanel, ExecutionToolbar, ProgressPanel } from "./ExecutionPanels";

const PdfPreview = lazy(() => import("./PdfPreview"));
export const reviewToolIds = new Set(["remove-blank", "detect-duplicates", "lecture-cleaner"]);
const descriptions: Record<string, string> = {
  "remove-blank": "Find likely blank pages and review them before removing them.",
  "detect-duplicates": "Find consecutive matching pages and review the suggested removals.",
  "lecture-cleaner": "Review likely animation steps and keep the final version of each slide.",
};

export function ReviewWorkspace({ tool }: { tool: Tool }) {
  const files = useWorkspaceFiles(tool);
  const current = files.files[0];
  const picker = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [name, setName] = useState(tool.defaultOutputName || "cleaned.pdf");
  const analysis = useToolExecution(tool.id, current?.id || "");
  const result = useToolExecution(tool.id, JSON.stringify([current?.id, selected, name]));
  const suggestions = analysis.result?.summary.indices;
  const count = current?.pageCount || 0;
  const busy = [analysis.phase, result.phase].some(phase => phase === "sending" || phase === "running");
  useEffect(() => { setSelected([]); }, [current?.id]);
  function select(value: PageSelection) { setSelected([...value.selected].sort((a, b) => a - b)); }
  return <div className="container tool-workspace merge-workspace page-tool-workspace">
    <header className="merge-heading">
      <Link className="text-link" to="/tools"><ArrowLeft size={15}/> All tools</Link>
      <h1>{tool.name}</h1><p>{descriptions[tool.id]}</p>
    </header>
    <FilePicker inputRef={picker} accept=".pdf" multiple={false} onFiles={incoming => files.addFiles(incoming)}/>
    <div className="merge-columns">
      <section className="merge-files merge-surface">
        <div className="merge-section-heading"><div><h2>PDF file</h2><p>Choose a document to review.</p></div></div>
        {files.issues.length > 0 && <div className="validation-issues" role="alert">{files.issues.map((issue, i) => <p key={i}>{issue}</p>)}</div>}
        {current && <FileList files={files.files} selected={current.id} onSelect={files.setSelected}
          onRemove={files.remove} onReplace={() => picker.current?.click()} locked={busy}/>}
        <DropZone onBrowse={() => picker.current?.click()} onFiles={incoming => files.addFiles(incoming)}
          formats={tool.supportedInput} multiple={false} compact={!!current} disabled={busy}/>
        {current && <a className="merge-preview-link" href="#review-preview"><ArrowDown size={14}/> Review pages below</a>}
      </section>
      <aside className="merge-settings merge-surface">
        <div className="merge-settings-icon"><Layers size={20}/></div><h2>Review pages</h2>
        <p className="merge-settings-description">Find suggested pages, then adjust the selection in the preview.</p>
        <button className="button button-secondary" disabled={!count || current?.phase !== "ready" || busy}
          onClick={() => { result.reset(); void analysis.run(files.files, { analyze: true }, false); }}>
          {suggestions ? "Scan again" : "Find suggested pages"}
        </button>
        {analysis.phase !== "complete" && <ProgressPanel state={analysis}/>}
        {suggestions && <>
          <p className="merge-hint">{suggestions.length} suggested · {selected.length} selected for removal</p>
          <ExecutionToolbar name={name} onNameChange={setName} busy={busy}
            disabled={!selected.length || selected.length >= count || !name.trim()}
            label="Save cleaned PDF" onRun={() => void result.run(files.files, { indices: selected, output_name: name })}/>
          {selected.length >= count && <p className="file-error">Keep at least one page.</p>}
          {result.phase !== "complete" && <ProgressPanel state={result}/>}
          <DownloadPanel result={result.result} onReset={result.reset}/>
        </>}
      </aside>
    </div>
    {current && <section id="review-preview" className="merge-preview merge-surface" inert={busy}>
      <div className="merge-section-heading"><div><h2><FileText size={18}/> Page review</h2>
        <p>{suggestions ? "Selected pages will be removed. Toggle any page to correct the suggestions." : current.file.name}</p></div></div>
      {current.phase === "ready" && <Suspense fallback={<p className="preview-message">Loading preview…</p>}>
        <PdfPreview key={current.id} file={current.file} editable={false} suggestedSelection={suggestions}
          onSelectionChange={select} onInfo={info => files.setPreviewInfo(current.id, info)}/>
      </Suspense>}
    </section>}
  </div>;
}
