import { useSyncExternalStore } from "react";
import "./OfflineBanner.css";

function subscribe(onChange) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);

  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

export default function OfflineBanner() {
  const isOnline = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {!isOnline && (
        <div className="pp-offline-banner">
          <strong>You’re offline.</strong>{" "}
          Check your connection. Some features may be unavailable,
          and displayed information may be out of date.
        </div>
      )}
    </div>
  );
}