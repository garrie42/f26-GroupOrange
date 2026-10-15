import StatusBadge from "./StatusBadge";
import "./components.css";

function parseDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function StatusTimeline({ history = [] }) {
  // Copy before sorting so the original history is unchanged.
  const events = [...history].sort((a, b) => {
    const first = parseDate(a.changedAt)?.getTime() ?? Infinity;
    const second = parseDate(b.changedAt)?.getTime() ?? Infinity;
    return first - second;
  });

  if (events.length === 0) {
    return <p className="pp-timeline-empty">No status changes yet.</p>;
  }

  return (
    <ol className="pp-status-timeline" aria-label="Status history">
      {events.map((event) => {
        const date = parseDate(event.changedAt);

        return (
          <li className="pp-status-timeline-item" key={event.id}>
            <div className="pp-status-timeline-heading">
              <StatusBadge status={event.status} />

              {date ? (
                <time dateTime={date.toISOString()}>
                  {date.toLocaleString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              ) : (
                <span>Date unavailable</span>
              )}
            </div>

            {event.changedBy && (
              <p className="pp-status-timeline-author">
                Updated by {event.changedBy}
              </p>
            )}

            {event.note && (
              <p className="pp-status-timeline-note">{event.note}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default StatusTimeline;