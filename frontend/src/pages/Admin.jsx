import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

// How often to re-check for new alerts. The automation job runs on its own
// schedule; polling lets a STALE -> ESCALATED change appear without a refresh.
const REFRESH_MS = 15000;

// Highest alert wins: a referral with both STALE and ESCALATED is ESCALATED.
function getAlertLevel(alerts) {
  return alerts.some((a) => a.alertType === "ESCALATED") ? "ESCALATED" : "STALE";
}

// Real timestamps, so this stays correct with the compressed demo timer too.
function formatInactive(lastActivityAt, now) {
  const minutes = Math.max(0, Math.floor((now - new Date(lastActivityAt)) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export default function Admin() {
  const [filter, setFilter] = useState("ALL");
  const [flagged, setFlagged] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    let stopped = false;

    async function loadAlerts() {
      try {
        const data = await apiFetch("/api/referrals/alerts");
        if (stopped) return;
        setFlagged(data.referrals);
        setError("");
        setLastUpdated(new Date());
      } catch (err) {
        if (!stopped) setError(err.message);
      } finally {
        if (!stopped) setLoading(false);
      }
    }

    loadAlerts();
    const timer = setInterval(loadAlerts, REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  const now = lastUpdated ?? new Date();

  const referrals = flagged.map((referral) => ({
    id: referral.referralId,
    shortId: referral.referralId.slice(0, 8),
    status: referral.status,
    patient: referral.patient.firstName,
    provider: referral.recProvider.name,
    inactive: formatInactive(referral.lastActivityAt, now),
    alertLevel: getAlertLevel(referral.alerts),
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

      {error && (
        <p style={{ color: "#dc2626" }}>
          {error}
        </p>
      )}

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
              {["Referral ID", "Patient", "Status", "Receiving Provider",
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
                <td style={{ padding: "14px" }} title={referral.id}>
                  {referral.shortId}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.patient}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.status.replace("_", " ")}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.provider}
                </td>
                <td style={{ padding: "14px" }}>
                  {referral.inactive}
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

        {!loading && filteredReferrals.length === 0 && (
          <p style={{ padding: "20px", textAlign: "center" }}>
            {referrals.length === 0
              ? "No flagged referrals right now."
              : "No referrals match this filter."}
          </p>
        )}

        {loading && (
          <p style={{ padding: "20px", textAlign: "center" }}>
            Loading flagged referrals...
          </p>
        )}
      </section>

      <p style={{ color: "#64748b", marginTop: "16px", fontSize: "13px" }}>
        {lastUpdated
          ? `Last updated ${lastUpdated.toLocaleTimeString()} · refreshes every ${REFRESH_MS / 1000} seconds`
          : "Connecting..."}
      </p>
    </main>
  );
}