import { useRef, useState } from "react";
import Button from "./Button";
import { uploadFile } from "../api/upload";
import "./FileUpload.css";

// Mirrors the backend rules in upload.routes.js
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_SIZE = 10 * 1024 * 1024;

function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "Only PDF, JPEG, and PNG files are allowed.";
  }
  if (file.size > MAX_SIZE) {
    return "File must be 10 MB or smaller.";
  }
  return "";
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// referralId: the referral to attach the file to (#135). Upload stays
// disabled until the page passes one in.
export default function FileUpload({ referralId }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | uploading | success | error
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  const isUploading = status === "uploading";

  function handleFile(selected) {
    if (!selected || isUploading) return;

    const validationError = validateFile(selected);
    setStatus("idle");
    setResult(null);

    if (validationError) {
      setFile(null);
      setError(validationError);
      return;
    }

    setError("");
    setFile(selected);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    handleFile(event.dataTransfer.files[0]);
  }

  function handleDragOver(event) {
    event.preventDefault();
    if (!isUploading) setIsDragging(true);
  }

  function handleInputChange(event) {
    handleFile(event.target.files[0]);
    event.target.value = "";
  }

  function reset() {
    setFile(null);
    setError("");
    setStatus("idle");
    setProgress(0);
    setResult(null);
  }

  async function handleUpload() {
    setError("");
    setProgress(0);
    setStatus("uploading");

    try {
      const data = await uploadFile(file, setProgress, referralId);
      setResult(data);
      setStatus("success");
    } catch (err) {
      setError(err.message);
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="upload-success">
        <p className="upload-success-title">Upload complete</p>

        {result?.patientNameMatched && (
          <p className="upload-hint">
            The patient name matches the selected referral.
          </p>
        )}

        <p className="upload-hint">
          {result?.fileName} ({formatSize(result?.fileSize ?? 0)})
        </p>

        {result?.referralId && (
          <p className="upload-hint">
            Attached to referral {result.referralId.slice(0, 8)}
          </p>
        )}

        <Button onClick={reset}>Upload another</Button>
      </div>
    );
  }

  return (
    <div>
      <div
        className={`upload-zone ${isDragging ? "upload-zone--active" : ""} ${
          isUploading ? "upload-zone--disabled" : ""
        }`}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isUploading && inputRef.current.click()}
      >
        <p className="upload-zone-text">Drag a file here, or click to browse</p>
        <p className="upload-hint">PDF, JPEG, or PNG · up to 10 MB</p>
        <p className="upload-hint">PDFs: up to 20 pages</p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          hidden
          onChange={handleInputChange}
        />
      </div>

      {error && <p className="upload-error">{error}</p>}

      {file && (
        <div className="upload-file">
          <span>
            {file.name} ({formatSize(file.size)})
          </span>
          <div className="upload-actions">
            <Button onClick={reset} disabled={isUploading}>
              Remove
            </Button>
            <Button onClick={handleUpload} disabled={isUploading || !referralId}>
              {isUploading ? "Uploading..." : status === "error" ? "Retry" : "Upload"}
            </Button>
          </div>
        </div>
      )}

      {isUploading && progress === 100 && (
        <p className="upload-hint" role="status">
          Reading the document and checking the patient name...
        </p>
      )}

      {isUploading && (
        <div className="upload-progress">
          <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
          <span className="upload-progress-label">{progress}%</span>
        </div>
      )}
    </div>
  );
}
