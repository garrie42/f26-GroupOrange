import Badge from "./Badge";

const statuses = {
  pending: { label: "Pending", variant: "pending" },
  in_review: { label: "In Review", variant: "review" },
  accepted: { label: "Accepted", variant: "accepted" },
  complete: { label: "Complete", variant: "complete" },
};

function StatusBadge({ status }) {
  const key = String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const config = statuses[key];

  return (
    <Badge variant={config?.variant ?? "neutral"}>
      {config?.label ?? "Unknown status"}
    </Badge>
  );
}

export default StatusBadge;