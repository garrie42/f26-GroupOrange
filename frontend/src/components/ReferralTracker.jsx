import { useEffect, useState } from "react";
import StatusBadge from "./StatusBadge";
import StatusTimeline from "./StatusTimeline";
import { getMyReferrals } from "../api/referrals";
import { getConsentOverview } from "../api/consents";
import "./ReferralTracker.css";

const STEPS = ["PENDING", "IN_REVIEW", "ACCEPTED", "COMPLETE"];

const STEP_LABELS = {
  PENDING: "Pending",
  IN_REVIEW: "In Review",
  ACCEPTED: "Accepted",
  COMPLETE: "Complete",
};

// Plain-language explanation of each status for patients (SRS 3.2.8.3.2)
const STATUS_DESCRIPTIONS = {
  PENDING: "Your referral was sent. The specialist hasn't started reviewing it yet.",
  IN_REVIEW: "The specialist is reviewing your referral and records.",
  ACCEPTED: "The specialist accepted your referral. You can now schedule your appointment.",
  COMPLETE: "This referral is complete.",
};

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Reshapes the backend's status history into the event format
// StatusTimeline expects. Adds a "Pending" event for when the referral
// was created if the history doesn't already include one.
function toTimelineEvents(referral) {
  const history = referral.statusHistory ?? [];

  const events = history.map((entry) => ({
    id: entry.historyId,
    status: entry.newStatus,
    changedAt: entry.changedAt,
  }));

  const hasCreationEvent = history.some((entry) => entry.oldStatus === null);
  if (!hasCreationEvent) {
    events.unshift({
      id: `${referral.referralId}-created`,
      status: "PENDING",
      changedAt: referral.createdAt,
    });
  }

  return events;
}

function ProgressSteps({ status }) {
  const currentIndex = STEPS.indexOf(status);

  return (
    <ol className="tracker-steps" aria-label="Referral progress">
      {STEPS.map((step, index) => {
        let state = "upcoming";
        if (index < currentIndex) state = "done";
        if (index === currentIndex) state = "current";

        return (
          <li
            key={step}
            className={`tracker-step tracker-step--${state}`}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="tracker-step-dot" aria-hidden="true" />
            <span className="tracker-step-label">{STEP_LABELS[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ReferralCard({ referral, provider }) {
  return (
    <article className="tracker-card">
      <div className="tracker-card-header">
        <div>
          <h4>
            {provider
              ? `Referral to ${provider.name}`
              : "Referral"}
          </h4>
          <p className="tracker-meta">
            {provider?.organization?.name
              ? `${provider.organization.name} · `
              : ""}
            Sent {formatDate(referral.createdAt)}
          </p>
        </div>
        <StatusBadge status={referral.status} />
      </div>

      <ProgressSteps status={referral.status} />

      <p className="tracker-description">
        {STATUS_DESCRIPTIONS[referral.status] ?? "Status unavailable."}
      </p>

      <details className="tracker-history">
        <summary>View history</summary>
        <StatusTimeline history={toTimelineEvents(referral)} />
      </details>
    </article>
  );
}

export default function ReferralTracker() {
  const [referrals, setReferrals] = useState([]);
  const [providersByReferral, setProvidersByReferral] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // allSettled: if provider names fail to load, the tracker still
    // shows statuses instead of failing completely
    Promise.allSettled([getMyReferrals(), getConsentOverview()])
      .then(([referralResult, overviewResult]) => {
        if (referralResult.status === "rejected") {
          setError(referralResult.reason?.message || "Couldn't load your referrals.");
          return;
        }

        setReferrals(referralResult.value ?? []);

        if (overviewResult.status === "fulfilled") {
          const lookup = Object.fromEntries(
            (overviewResult.value.referrals ?? []).map((r) => [r.referralId, r.recProvider])
          );
          setProvidersByReferral(lookup);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="tracker-hint">Loading your referrals…</p>;
  if (error) return <p className="tracker-error" role="alert">{error}</p>;

  const active = referrals.filter((r) => r.status !== "COMPLETE");
  const completed = referrals.filter((r) => r.status === "COMPLETE");

  return (
    <section className="tracker">
      <h2>Referral Status</h2>
      <p className="tracker-hint">
        Track where each of your referrals is in the process.
      </p>

      <h3>Active referrals</h3>
      {active.length === 0 ? (
        <p className="tracker-hint">You don't have any active referrals.</p>
      ) : (
        <div className="tracker-list">
          {active.map((referral) => (
            <ReferralCard
              key={referral.referralId}
              referral={referral}
              provider={providersByReferral[referral.referralId]}
            />
          ))}
        </div>
      )}

      {completed.length > 0 && (
        <>
          <h3>Completed referrals</h3>
          <div className="tracker-list">
            {completed.map((referral) => (
              <ReferralCard
                key={referral.referralId}
                referral={referral}
                provider={providersByReferral[referral.referralId]}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
