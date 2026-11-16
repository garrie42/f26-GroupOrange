
import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";
import "./Admin.css";

const REFRESH_MS = 15000;

// Highest alert wins.
function getAlertLevel(alerts) {
  return alerts.some((a) => a.alertType === "ESCALATED")
    ? "ESCALATED"
    : "STALE";
}

function formatInactive(lastActivityAt, now) {
  const minutes = Math.max(
    0,
    Math.floor((now - new Date(lastActivityAt)) / 60000)
  );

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

  return (
    <main className="admin-console">
      <header className="admin-page-header">
        <h1>Admin Console</h1>
        <p>Referral Monitoring Dashboard</p>
      </header>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      <div className="admin-stats">
        <div className="admin-stat-card">
          <p>Total Flagged Referrals</p>
          <h2>{referrals.length}</h2>
        </div>

        <div className="admin-stat-card">
          <p>Stale Referrals (48+ hrs)</p>
          <h2 className="admin-stat-stale">
            {staleCount}
          </h2>
        </div>

        <div className="admin-stat-card">
          <p>Escalated Referrals (72+ hrs)</p>
          <h2 className="admin-stat-escalated">
            {escalatedCount}
          </h2>
        </div>
      </div>

      <section className="admin-referrals-section">
        <div className="admin-section-header">
          <h2>Flagged Referrals</h2>

          <div className="admin-filter">
            <label htmlFor="alert-filter">
              Filter by alert
            </label>

            <select
              id="alert-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="ALL">All Referrals</option>
              <option value="STALE">Stale</option>
              <option value="ESCALATED">Escalated</option>
            </select>
          </div>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-referrals-table">
            <thead>
              <tr>
                <th>Referral ID</th>
                <th>Patient</th>
                <th>Status</th>
                <th>Receiving Provider</th>
                <th>Inactive Time</th>
                <th>Alert Level</th>
              </tr>
            </thead>

            <tbody>
              {filteredReferrals.map((referral) => (
                <tr
                  key={referral.id}
                  className={
                    referral.alertLevel === "ESCALATED"
                      ? "admin-row-escalated"
                      : ""
                  }
                >
                  <td title={referral.id}>
                    <span className="admin-referral-id">
                      {referral.shortId}
                    </span>
                  </td>

                  <td>{referral.patient}</td>

                  <td>
                    <span className="admin-status">
                      {referral.status.replace(/_/g, " ")}
                    </span>
                  </td>

                  <td>{referral.provider}</td>

                  <td>{referral.inactive}</td>

                  <td>
                    <span
                      className={`admin-alert-badge ${
                        referral.alertLevel === "ESCALATED"
                          ? "admin-alert-escalated"
                          : "admin-alert-stale"
                      }`}
                    >
                      {referral.alertLevel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && filteredReferrals.length === 0 && (
          <p className="admin-empty-state">
            {referrals.length === 0
              ? "No flagged referrals right now."
              : "No referrals match this filter."}
          </p>
        )}

        {loading && (
          <p className="admin-empty-state">
            Loading flagged referrals...
          </p>
        )}
      </section>

      <p className="admin-last-updated">
        {lastUpdated
          ? `Last updated ${lastUpdated.toLocaleTimeString()} · refreshes every ${REFRESH_MS / 1000} seconds`
          : "Connecting..."}
      </p>
    </main>
  );
}
