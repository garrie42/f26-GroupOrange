import { useRef, useState } from "react";
import Button from "./Button";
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

export default function FileUpload() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  function handleFile(selected) {
    if (!selected) return;

    const validationError = validateFile(selected);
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
    setIsDragging(true);
  }

  function handleInputChange(event) {
    handleFile(event.target.files[0]);
    // Reset so picking the same file again still fires onChange
    event.target.value = "";
  }

  return (
    <div>
      <div
        className={`upload-zone ${isDragging ? "upload-zone--active" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current.click()}
      >
        <p className="upload-zone-text">Drag a file here, or click to browse</p>
        <p className="upload-hint">PDF, JPEG, or PNG up to 10 MB</p>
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
          <Button onClick={() => setFile(null)}>Remove</Button>
        </div>
      )}
    </div>
  );
}
