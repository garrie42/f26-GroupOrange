
import { useEffect, useState } from "react";
import { getConsentOverview } from "../api/consents";
import "./PatientActivity.css";

function formatDate(date) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function PatientActivity() {
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadActivity() {
      try {
        const { referrals = [], consents = [] } =
          await getConsentOverview();

        const referralById = Object.fromEntries(
          referrals.map((referral) => [
            referral.referralId,
            referral,
          ])
        );

        const events = [];

        referrals.forEach((referral) => {
          events.push({
            id: `referral-${referral.referralId}`,
            type: "referral",
            title: "Referral Created",
            description: `Referral to ${
              referral.recProvider?.name ?? "a healthcare provider"
            }`,
            date: referral.createdAt,
          });
        });

        consents.forEach((consent) => {
          const referral = referralById[consent.referralId];
          const provider =
            referral?.recProvider?.name ?? "a healthcare provider";

          if (consent.grantedAt) {
            events.push({
              id: `grant-${consent.consentId}`,
              type: "granted",
              title: "Consent Granted",
              description: `You authorized sharing with ${provider}.`,
              date: consent.grantedAt,
            });
          }

          if (consent.revokedAt) {
            events.push({
              id: `revoke-${consent.consentId}`,
              type: "revoked",
              title: "Record Access Revoked",
              description: `You revoked access for ${provider}.`,
              date: consent.revokedAt,
            });
          }
        });

        events.sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        );

        if (active) {
          setActivity(events);
          setError("");
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadActivity();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="patient-activity">
      <div className="activity-header">
        <h2>Activity & History</h2>
        <p>
          Review your referral history and changes to record-sharing
          permissions.
        </p>
      </div>

      {loading && <p>Loading activity...</p>}

      {error && (
        <p className="activity-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && activity.length === 0 && (
        <p className="activity-empty">
          No activity has been recorded yet.
        </p>
      )}

      {!loading && !error && activity.length > 0 && (
        <div className="activity-timeline">
          {activity.map((event) => (
            <article
              className={`activity-item ${event.type}`}
              key={event.id}
            >
              <div className="activity-indicator" aria-hidden="true" />

              <div className="activity-card">
                <div className="activity-card-header">
                  <h3>{event.title}</h3>
                  <time dateTime={event.date}>
                    {formatDate(event.date)}
                  </time>
                </div>

                <p>{event.description}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
