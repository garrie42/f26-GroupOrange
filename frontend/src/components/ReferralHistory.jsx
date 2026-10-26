import { useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import StatusTimeline from "./StatusTimeline";

export default function ReferralHistory() {
  const [email, setEmail] = useState("test.provider@patientpath.dev");
  const [referrals, setReferrals] = useState([]);
  const [connection, setConnection] = useState("Connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!import.meta.env.DEV) return;

    let stopped = false;
    let socket;
    let retryTimer;
    let latestRequest = 0;
    const controller = new AbortController();

    setReferrals([]);
    setError("");
    setLoading(true);
    setConnection("Connecting");

    async function loadReferrals() {
      const requestId = ++latestRequest;

      try {
        const response = await fetch("/api/referrals", {
          headers: { "x-dev-user": email },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Could not load referrals (${response.status}).`);
        }

        const data = await response.json();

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

  if (!import.meta.env.DEV) {
    return <p>Live referral testing is available in development mode.</p>;
  }

  return (
    <section aria-label="Referral status history">
      <h2>Referral Status History</h2>

      <label>
        Development test account:{" "}
        <select value={email} onChange={(event) => setEmail(event.target.value)}>
          <option value="test.provider@patientpath.dev">Test Provider</option>
          <option value="test.specialist@patientpath.dev">Test Specialist</option>
        </select>
      </label>

      <p role="status">Live updates: {connection}</p>
      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p>Loading referrals…</p>
      ) : (
        <>
          {!error && referrals.length === 0 && (
            <p>No referrals to display.</p>
          )}

          {referrals.map((referral) => (
            <article key={referral.referralId}>
              <h3>Referral {referral.referralId}</h3>
              <StatusBadge status={referral.status} />
              <StatusTimeline
                history={(referral.statusHistory ?? []).map((event) => ({
                  id: event.historyId,
                  status: event.newStatus,
                  changedAt: event.changedAt,
                }))}
              />
            </article>
          ))}
        </>
      )}
    </section>
  );
}