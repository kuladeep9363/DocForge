import { Download, Play, RotateCcw } from "lucide-react";
import { downloadResult, type ExecutionResult, type ExecutionState } from "../../hooks/useToolExecution";
import { formatBytes } from "../../lib/fileValidation";

export function OperationStatus({ state }: { state: ExecutionState }) {
  return <span className={`operation-status ${state.phase}`} role="status">
    {state.phase === "idle" ? "Ready to configure" : state.message}
  </span>;
}

export function ExecutionSummary({ files, pages }: { files: number; pages?: number }) {
  return <div className="execution-summary"><span><strong>{files}</strong> {files === 1 ? "file" : "files"}</span>
    <span><strong>{pages ?? "—"}</strong> output pages</span></div>;
}

export function ExecutionToolbar({ name, onNameChange, onRun, disabled, busy, label }: {
  name: string; onNameChange: (name: string) => void; onRun: () => void; disabled: boolean; busy: boolean; label: string;
}) {
  return <div className="execution-toolbar">
    <label>Output filename<input value={name} maxLength={150} disabled={busy} onChange={event => onNameChange(event.target.value)}/></label>
    <button className="button button-primary" disabled={disabled || busy} onClick={onRun}><Play size={16}/> {label}</button>
  </div>;
}

export function ProgressPanel({ state }: { state: ExecutionState }) {
  if (state.phase === "idle") return null;
  return <section className="workspace-panel progress-panel">
    <OperationStatus state={state}/>
    {state.phase === "sending" ? <progress aria-label="Sending files"/> : state.phase === "running"
      ? <progress aria-label="Processing progress" value={state.progress} max={100}/> : null}
    {state.phase === "error" && <p className="file-error" role="alert">{state.message}</p>}
  </section>;
}

export function ResultActions({ result, onReset }: { result: ExecutionResult; onReset: () => void }) {
  return <div className="result-actions">
    <button className="button button-primary" onClick={() => downloadResult(result)}><Download size={16}/> Download</button>
    <button className="button button-secondary" onClick={onReset}><RotateCcw size={16}/> Clear result</button>
  </div>;
}

export function DownloadPanel({ result, onReset }: { result?: ExecutionResult; onReset: () => void }) {
  if (!result) return null;
  return <section className="workspace-panel download-panel">
    <h2><Download size={18}/> Result ready</h2>
    <p>{result.filename} · {formatBytes(result.size)}{result.summary.pages !== undefined ? ` · ${result.summary.pages} pages` : ""}</p>
    <ResultActions result={result} onReset={onReset}/>
  </section>;
}
