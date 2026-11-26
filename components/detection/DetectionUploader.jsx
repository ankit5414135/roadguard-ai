"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, ScanSearch } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { ACCEPT_ATTRIBUTE, MAX_UPLOAD_BYTES, SIMULATION_NOTICE, validateUploadMeta } from "@/lib/detection";

// Choose or drop a photo, check it, send it, then open the result page.
export default function DetectionUploader() {
  const router = useRouter();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Free the temporary preview address when it is replaced or the page closes
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function choose(selected) {
    setError("");
    if (!selected) return;
    const problem = validateUploadMeta(selected);
    if (problem) {
      setFile(null);
      setPreview("");
      setError(problem);
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  async function submit(event) {
    event.preventDefault();
    if (!file) return setError("Choose a photo first.");
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("image", file);
      const response = await fetch("/api/detections", { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Upload failed. Please try again.");
        setBusy(false);
        return;
      }
      router.push(`/detection/${data.scan.scanId}`);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <h2 className="flex items-center gap-2 font-semibold">
          <ScanSearch className="h-4 w-4 text-brand" aria-hidden="true" />
          Analyze a road photo
        </h2>
        <p className="mt-1 text-sm text-muted">JPG, PNG or WebP, up to {MAX_UPLOAD_BYTES / 1024 / 1024} MB.</p>

        <label
          htmlFor="detection-image"
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0]); }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-brand bg-brand-soft" : "border-border hover:bg-surface-muted"}`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Preview of the chosen photo" className="max-h-64 rounded-lg" />
          ) : (
            <>
              <ImagePlus className="h-8 w-8 text-muted" aria-hidden="true" />
              <span className="text-sm font-medium">Click to choose a photo, or drop it here</span>
            </>
          )}
          {file && <span className="text-xs text-muted">{file.name}</span>}
        </label>
        <input ref={inputRef} id="detection-image" type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />

        {error && <Alert tone="error" className="mt-4">{error}</Alert>}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy} disabled={!file}>
            {busy ? "Analyzing..." : "Analyze photo"}
          </Button>
          {file && !busy && (
            <Button type="button" variant="secondary" onClick={() => { setFile(null); setPreview(""); setError(""); if (inputRef.current) inputRef.current.value = ""; }}>
              Remove photo
            </Button>
          )}
        </div>
        <p className="mt-4 text-xs text-muted">{SIMULATION_NOTICE}</p>
      </form>
    </Card>
  );
}
