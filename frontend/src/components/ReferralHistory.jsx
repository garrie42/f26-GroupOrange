import { useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import StatusTimeline from "./StatusTimeline";
import { apiFetch, getCurrentUserEmail } from "../api/client";
import { NEXT_STATUS, updateReferralStatus } from "../api/referrals";

// "IN_REVIEW" -> "In Review"
function statusLabel(status) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}
// Key the inner component by the signed-in email so React resets its state when accounts change. 
// This replaces manual resets in the effect and keeps the previous account's referral state from carrying over.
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
      url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("devUser", email);

      socket = new WebSocket(url);

      socket.onmessage = (event) => {
        if (stopped) return;

        try {
          const message = JSON.parse(event.data);

          if (message.type === "connection.ready") {
            setConnection("Live");
            // Reload after authentication and every reconnection.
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
          setError(event.reason || "Development authentication was rejected.");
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
      const updated = await updateReferralStatus(referral.referralId, nextStatus);
      // Show the new status right away in this tab. The WebSocket broadcast
      // then reloads the full history here and in every other signed-in tab.
      setReferrals((current) =>
        current.map((r) =>
          r.referralId === updated.referralId ? { ...r, status: updated.status } : r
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
    <section aria-label="Referral status history">
      <h2>Referral Status History</h2>

      <p>Signed in as {email}</p>
      <p role="status">Live updates: {connection}</p>
      {error && <p role="alert">{error}</p>}
      {updateError && <p role="alert">{updateError}</p>}

      {loading ? (
        <p>Loading referrals…</p>
      ) : (
        <>
          {!error && referrals.length === 0 && (
            <p>No referrals to display.</p>
          )}

          {referrals.map((referral) => {
            const nextStatus = NEXT_STATUS[referral.status];
            const updating = updatingId === referral.referralId;

            return (
              <article key={referral.referralId}>
                <h3>Referral {referral.referralId}</h3>
                <StatusBadge status={referral.status} />

                {nextStatus && (
                  <button
                    type="button"
                    disabled={updatingId !== null}
                    onClick={() => advanceStatus(referral)}
                    style={{ marginLeft: "0.75rem" }}
                  >
                    {updating ? "Updating…" : `Move to ${statusLabel(nextStatus)}`}
                  </button>
                )}

                <StatusTimeline
                  history={(referral.statusHistory ?? []).map((event) => ({
                    id: event.historyId,
                    status: event.newStatus,
                    changedAt: event.changedAt,
                  }))}
                />
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}