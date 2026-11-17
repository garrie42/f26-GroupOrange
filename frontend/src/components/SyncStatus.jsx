import "./SyncStatus.css";

const statuses = {
  syncing: {
    label: "Syncing",
    description: "Updates are being synchronized.",
  },
  synced: {
    label: "Synced",
    description: "The displayed data is up to date.",
  },
  pending: {
    label: "Pending",
    description: "Updates are waiting to synchronize.",
  },
};

export default function SyncStatus({ status = "pending" }) {
  const currentStatus = Object.hasOwn(statuses, status)
    ? status
    : "pending";

  const { label, description } = statuses[currentStatus];

  return (
    <span
      className={`pp-sync-status pp-sync-status--${currentStatus}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      title={description}
    >
      <span className="pp-sync-status-icon" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}