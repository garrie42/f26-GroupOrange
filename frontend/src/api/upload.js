import { getCurrentUserEmail } from "./client";

// Uses XMLHttpRequest instead of fetch because fetch can't report
// upload progress.
//
// referralId attaches the file to that referral (#135). The backend then
// creates a records row linked to it. Only the referring provider can attach.
export function uploadFile(file, onProgress, referralId) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    if (referralId) formData.append("referralId", referralId);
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
    // DEV ONLY: same signed-in user apiFetch sends (see api/client.js).
    const email = getCurrentUserEmail();
    if (email) xhr.setRequestHeader("x-dev-user", email);
    // Don't set Content-Type. The browser adds the multipart boundary itself.
    xhr.send(formData);
  });
}