
import { useEffect, useState } from "react";
import { getConsentOverview } from "../api/consents";
import "./PatientRecords.css";

function formatDate(date) {
  if (!date) return "Not available";
  return new Date(date).toLocaleDateString();
}

function formatStatus(status) {
  if (!status) return "Unknown";
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function PatientRecords() {
  const [referrals, setReferrals] = useState([]);
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRecords() {
      try {
        const data = await getConsentOverview();

        if (active) {
          setReferrals(data.referrals ?? []);
          setConsents(data.consents ?? []);
          setError("");
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRecords();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="patient-records">
      <div className="records-header">
        <h2>My Shared Records</h2>
        <p>
          Review your referrals and see which healthcare providers
          you have authorized to receive associated records.
        </p>
      </div>

      {loading && <p>Loading your information...</p>}

      {error && (
        <p className="records-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && referrals.length === 0 && (
        <p className="records-empty">
          No referrals or record-sharing information available yet.
        </p>
      )}

      {!loading && !error && (
        <div className="records-list">
          {referrals.map((referral) => {
            const activeConsent = consents.some(
              (consent) =>
                consent.referralId === referral.referralId &&
                consent.isActive
            );

            return (
              <article className="record-card" key={referral.referralId}>
                <div className="record-card-header">
                  <h3>
                    {referral.recProvider?.organization?.name ??
                      "Healthcare Referral"}
                  </h3>

                  <span
                    className={
                      activeConsent
                        ? "record-access granted"
                        : "record-access not-granted"
                    }
                  >
                    {activeConsent ? "Consent Granted" : "No Active Consent"}
                  </span>
                </div>

                <div className="record-details">
                  <p>
                    <strong>Receiving Provider:</strong>{" "}
                    {referral.recProvider?.name ?? "Not available"}
                  </p>

                  <p>
                    <strong>Referral Status:</strong>{" "}
                    {formatStatus(referral.status)}
                  </p>

                  <p>
                    <strong>Referral Created:</strong>{" "}
                    {formatDate(referral.createdAt)}
                  </p>

                  <p>
                    <strong>Organization Type:</strong>{" "}
                    {referral.recProvider?.organization?.type ??
                      "Not available"}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
