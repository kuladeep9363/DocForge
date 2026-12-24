export type UploadPhase = "queued" | "uploading" | "validating" | "ready" | "error";

export function UploadStatus({ phase, progress, error }: { phase: UploadPhase; progress: number; error?: string }) {
  const label = phase === "queued" ? "Waiting" : phase === "uploading" ? `Uploading · ${progress}%`
    : phase === "validating" ? "Validating" : phase === "ready" ? "Validated" : "Failed";
  return <div className={`upload-status ${phase}`}>
    <span className="status-label">{label}</span>
    {phase === "uploading" && <progress aria-label="Upload progress" max={100} value={progress}/>}
    {error && <span className="file-error">{error}</span>}
  </div>;
}

