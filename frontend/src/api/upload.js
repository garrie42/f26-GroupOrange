// DEV ONLY: stands in for a real session until login issues tokens.
// See backend/src/middleware/devAuth.js. Replace with the real auth
// header once sessions exist.
const DEV_USER = "test.provider@patientpath.dev";

// Uses XMLHttpRequest instead of fetch because fetch can't report
// upload progress.
export function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", file); // field name must match upload.single("file")

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Response wasn't JSON, fall through to the generic message
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else if (xhr.status >= 500) {
        reject(new Error("The server isn't responding right now. Please try again in a moment."));
      } else {
        // Backend sends { error }, some routes send { message }
        reject(new Error(data.error || data.message || `Upload failed (${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error("Unable to connect to the server."));

    xhr.open("POST", "/api/upload");
    xhr.setRequestHeader("x-dev-user", DEV_USER);
    // Don't set Content-Type. The browser adds the multipart boundary itself.
    xhr.send(formData);
  });
}
