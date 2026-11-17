
import { useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import StatusTimeline from "./StatusTimeline";
import { apiFetch, getCurrentUserEmail } from "../api/client";
import { NEXT_STATUS, updateReferralStatus } from "../api/referrals";
import "./ReferralHistory.css";

function statusLabel(status) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

export default function ReferralHistory() {
  const email = getCurrentUserEmail();

  return (
    <ReferralHistoryForUser
      key={email ?? "signed-out"}
      email={email}
    />
  );
}

function ReferralHistoryForUser({ email }) {
  const [referrals, setReferrals] = useState([]);
  const [connection, setConnection] = useState("Connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [updateError, setUpdateError] = useState("");

  useEffect(() => {
    if (!import.meta.env.DEV || !email) return;

    let stopped = false;
    let socket;
    let retryTimer;
    let latestRequest = 0;
    const controller = new AbortController();

    async function loadReferrals() {
      const requestId = ++latestRequest;

      try {
        const data = await apiFetch("/api/referrals", {
          signal: controller.signal,
        });

        if (!Array.isArray(data.referrals)) {
          throw new Error("The server returned an invalid referral list.");
        }

        if (!stopped && requestId === latestRequest) {
          setReferrals(data.referrals);
          setError("");
        }
      } catch (err) {
        if (!stopped && requestId === latestRequest) {
          setError(err.message);
        }
      } finally {
        if (!stopped && requestId === latestRequest) {
          setLoading(false);
        }
      }
    }

    function connect() {
      if (stopped) return;

      const url = new URL("/ws", window.location.origin);
      url.protocol =
        window.location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("devUser", email);

      socket = new WebSocket(url);

      socket.onmessage = (event) => {
        if (stopped) return;

        try {
          const message = JSON.parse(event.data);

          if (message.type === "connection.ready") {
            setConnection("Live");
            loadReferrals();
          } else if (message.type === "referral.status_changed") {
            loadReferrals();
          }
        } catch {
          setError("Received an unreadable live update.");
        }
      };

      socket.onerror = () => {
        if (!stopped) setConnection("Connection error");
      };

      socket.onclose = (event) => {
        if (stopped) return;

        if (event.code === 1008) {
          setConnection("Unavailable");
          setError(
            event.reason || "Development authentication was rejected."
          );
          return;
        }

        setConnection("Reconnecting");
        retryTimer = window.setTimeout(connect, 3000);
      };
    }

    loadReferrals();
    connect();

    return () => {
      stopped = true;
      controller.abort();
      window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [email]);

  async function advanceStatus(referral) {
    const nextStatus = NEXT_STATUS[referral.status];
    if (!nextStatus) return;

    setUpdatingId(referral.referralId);
    setUpdateError("");

    try {
      const updated = await updateReferralStatus(
        referral.referralId,
        nextStatus
      );

      setReferrals((current) =>
        current.map((r) =>
          r.referralId === updated.referralId
            ? { ...r, status: updated.status }
            : r
        )
      );
    } catch (err) {
      setUpdateError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  if (!import.meta.env.DEV) {
    return <p>Live referral testing is available in development mode.</p>;
  }

  if (!email) {
    return <p>Sign in to see your referrals.</p>;
  }

  return (
    <section
      className="referral-history"
      aria-label="Referral status history"
    >
      <div className="referral-history-header">
        <div>
          <h2>Referral Status History</h2>
          <p className="referral-history-subtitle">
            Track and manage your patient referrals.
          </p>
        </div>

        <div className="referral-history-header-right">
          {!loading && !error && (
            <span className="referral-history-count">
              {referrals.length}{" "}
              {referrals.length === 1 ? "Referral" : "Referrals"}
            </span>
          )}

          <div
            className={`referral-connection ${
              connection === "Live" ? "is-live" : ""
            }`}
            role="status"
          >
            <span className="referral-connection-dot" />
            {connection}
          </div>
        </div>
      </div>

      {error && (
        <p className="referral-history-error" role="alert">
          {error}
        </p>
      )}

      {updateError && (
        <p className="referral-history-error" role="alert">
          {updateError}
        </p>
      )}

      {loading ? (
        <div className="referral-empty-state">
          Loading referrals...
        </div>
      ) : (
        <>
          {!error && referrals.length === 0 && (
            <div className="referral-empty-state">
              No referrals to display.
            </div>
          )}

          <div className="referral-card-list">
            {referrals.map((referral) => {
              const nextStatus = NEXT_STATUS[referral.status];
              const updating = updatingId === referral.referralId;

              return (
                <article
                  className="referral-card"
                  key={referral.referralId}
                >
                  <div className="referral-card-header">
                    <div className="referral-card-identification">
                      <span className="referral-card-label">
                        REFERRAL ID
                      </span>

                      <h3>{referral.referralId}</h3>
                    </div>

                    <div className="referral-card-status">
                      <span className="referral-card-label">
                        CURRENT STATUS
                      </span>

                      <StatusBadge status={referral.status} />
                    </div>
                  </div>

                  <div className="referral-card-body">
                    <div className="referral-card-details">
                      <div className="referral-detail">
                        <span className="referral-card-label">
                          PATIENT
                        </span>
                        <span className="referral-detail-value">
                          {referral.patient?.firstName || "Unavailable"}
                        </span>
                      </div>

                      <div className="referral-detail">
                        <span className="referral-card-label">
                          REFERRING PROVIDER
                        </span>
                        <span className="referral-detail-value">
                          {referral.refProvider?.name || "Unavailable"}
                        </span>
                      </div>

                      <div className="referral-detail">
                        <span className="referral-card-label">
                          RECEIVING PROVIDER
                        </span>
                        <span className="referral-detail-value">
                          {referral.recProvider?.name || "Unavailable"}
                        </span>
                      </div>

                      <div className="referral-detail">
                        <span className="referral-card-label">
                          DATE CREATED
                        </span>
                        <span className="referral-detail-value">
                          {referral.createdAt
                            ? new Date(
                                referral.createdAt
                              ).toLocaleDateString()
                            : "Unavailable"}
                        </span>
                      </div>
                    </div>

                    <div className="referral-card-section">
                      <h4>Status History</h4>

                      <StatusTimeline
                        history={(
                          referral.statusHistory ?? []
                        ).map((event) => ({
                          id: event.historyId,
                          status: event.newStatus,
                          changedAt: event.changedAt,
                        }))}
                      />
                    </div>
                  </div>

                  {nextStatus && referral.canUpdateStatus && (
                    <div className="referral-card-footer">
                      <button
                        type="button"
                        className="referral-action-button"
                        disabled={updatingId !== null}
                        onClick={() => advanceStatus(referral)}
                      >
                        {updating
                          ? "Updating..."
                          : `Move to ${statusLabel(nextStatus)}`}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
