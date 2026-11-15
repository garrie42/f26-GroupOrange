import { useEffect } from "react";
import "./Notification.css";

const labels = {
  success: "Success",
  info: "Information",
  warning: "Warning",
  error: "Error",
};

export default function Notification({
  message,
  title,
  variant = "info",
  mode = "banner",
  duration = 0,
  onClose,
}) {
  const type = Object.hasOwn(labels, variant) ? variant : "info";

  useEffect(() => {
    if (!message || duration <= 0 || !onClose) return;

    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div
      className={`pp-notification pp-notification--${type} ${
        mode === "toast" ? "pp-notification--toast" : ""
      }`}
      role={type === "error" || type === "warning" ? "alert" : "status"}
      aria-atomic="true"
    >
      <div className="pp-notification-content">
        <strong>{title || labels[type]}</strong>
        <p>{message}</p>
      </div>

      {onClose && (
        <button
          type="button"
          className="pp-notification-close"
          aria-label="Dismiss notification"
          onClick={onClose}
        >
          ×
        </button>
      )}
    </div>
  );
}