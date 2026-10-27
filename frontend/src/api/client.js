// Shared API helper.
//
// DEV ONLY: real sessions don't exist yet, so after login we remember the
// signed-in email and send it in the x-dev-user header that devAuth.js reads.
// When real sessions land, only this file should need to change.
//
// sessionStorage is per browser tab, so two tabs can be signed in as two
// different users (e.g. provider in one tab, admin staff in the other).

const USER_KEY = "patientpath.devUserEmail";

export function setCurrentUserEmail(email) {
  try {
    sessionStorage.setItem(USER_KEY, email);
  } catch {
    // Storage unavailable (private mode, etc.). Requests will go out unauthenticated.
  }
}

export function getCurrentUserEmail() {
  try {
    return sessionStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

export function clearCurrentUser() {
  try {
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // Nothing to clear.
  }
}

// fetch() wrapper: adds the dev identity header, sends/parses JSON, and turns
// error responses into Error objects with a readable message.
export async function apiFetch(path, { body, headers, ...options } = {}) {
  const email = getCurrentUserEmail();

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(email ? { "x-dev-user": email } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Unable to connect to the server.");
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Response wasn't JSON; fall through to the generic messages below.
  }

  if (response.ok) {
    return data;
  }
  if (response.status === 401) {
    throw new Error("Please sign in first.");
  }
  if (response.status === 403) {
    throw new Error(data.error || data.message || "You don't have access to this.");
  }
  if (response.status >= 500) {
    throw new Error("The server isn't responding right now. Please try again in a moment.");
  }
  // Backend sends { error }, some routes send { message } (same as upload.js).
  throw new Error(data.error || data.message || `Request failed (${response.status}).`);
}