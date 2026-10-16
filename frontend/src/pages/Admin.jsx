
import { useState } from "react";

// Demo data until the referral alerts API is available.
const mockReferrals = [
  {
    id: "REF-001",
    status: "PENDING",
    provider: "Dr. Smith",
    hoursInactive: 50,
  },
  {
    id: "REF-002",
    status: "IN_REVIEW",
    provider: "Dr. Johnson",
    hoursInactive: 76,
  },
  {
    id: "REF-003",
    status: "PENDING",
    provider: "Dr. Williams",
    hoursInactive: 80,
  },
  {
    id: "REF-004",
    status: "IN_REVIEW",
    provider: "Dr. Davis",
    hoursInactive: 55,
  },
];

function getAlertLevel(hours) {
  if (hours >= 72) return "ESCALATED";
  if (hours >= 48) return "STALE";
  return "ACTIVE";
}

export default function Admin() {
  const [filter, setFilter] = useState("ALL");

  const referrals = mockReferrals.map((referral) => ({
    ...referral,
    alertLevel: getAlertLevel(referral.hoursInactive),
  }));

  const staleCount = referrals.filter(
    (r) => r.alertLevel === "STALE"
  ).length;

  const escalatedCount = referrals.filter(
    (r) => r.alertLevel === "ESCALATED"
  ).length;

  const filteredReferrals = referrals.filter(
    (r) => filter === "ALL" || r.alertLevel === filter
  );

  const cardStyle = {
    background: "#ffffff",
    padding: "20px",
    borderRadius: "10px",
    border: "1px solid #e2e8f0",
    flex: "1",
    minWidth: "160px",
  };

  return (
    <main style={{
      padding: "32px",
      background: "#f8fafc",
      minHeight: "100vh",
      fontFamily: "Arial, sans-serif",
      color: "#1e293b",
    }}>
      <h1>Admin Console</h1>
      <p style={{ color: "#64748b" }}>
        Referral Monitoring Dashboard
      </p>

      <div style={{
        display: "flex",
        gap: "16px",
        flexWrap: "wrap",
        marginTop: "24px",
        marginBottom: "32px",
      }}>
        <div style={cardStyle}>
          <p>Total Flagged Referrals</p>
          <h2>{referrals.length}</h2>
        </div>

        <div style={cardStyle}>
          <p>Stale Referrals (48+ hrs)</p>
          <h2 style={{ color: "#b45309" }}>
            {staleCount}
          </h2>
        </div>

        <div style={cardStyle}>
          <p>Escalated Referrals (72+ hrs)</p>
          <h2 style={{ color: "#dc2626" }}>
            {escalatedCount}
          </h2>
        </div>
      </div>

      <section style={{
        background: "white",
        padding: "24px",
        borderRadius: "10px",
        border: "1px solid #e2e8f0",
        overflowX: "auto",
      }}>
        <h2>Flagged Referrals</h2>

        <label htmlFor="alert-filter">
          Filter by alert:
        </label>{" "}
        <select
          id="alert-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{
            padding: "8px",
            marginBottom: "20px",
            borderRadius: "6px",
          }}
        >
          <option value="ALL">All Referrals</option>
          <option value="STALE">Stale</option>
          <option value="ESCALATED">Escalated</option>
        </select>

        <table style={{
          width: "100%",
          borderCollapse: "collapse",
          textAlign: "left",
        }}>
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              {["Referral ID", "Status", "Receiving Provider",
                "Inactive Time", "Alert Level"].map((heading) => (
                <th key={heading} style={{ padding: "14px" }}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {filteredReferrals.map((referral) => (
              <tr
                key={referral.id}
                style={{
                  borderBottom: "1px solid #e2e8f0",
                  background:
                    referral.alertLevel === "ESCALATED"
                      ? "#fef2f2"
                      : "white",
                }}
              >
                <td style={{ padding: "14px" }}>
                  {referral.id}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.status.replace("_", " ")}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.provider}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.hoursInactive} hours
                </td>
                <td style={{ padding: "14px" }}>
                  <span style={{
                    padding: "6px 10px",
                    borderRadius: "6px",
                    fontWeight: "bold",
                    background:
                      referral.alertLevel === "ESCALATED"
                        ? "#fee2e2"
                        : "#fef3c7",
                    color:
                      referral.alertLevel === "ESCALATED"
                        ? "#991b1b"
                        : "#92400e",
                  }}>
                    {referral.alertLevel}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredReferrals.length === 0 && (
          <p style={{ padding: "20px", textAlign: "center" }}>
            No referrals match this filter.
          </p>
        )}
      </section>

      <p style={{ color: "#64748b", marginTop: "16px", fontSize: "13px" }}>
        Demo mode: displaying sample referral data.
        Live API integration pending.
      </p>
    </main>
  );
}
