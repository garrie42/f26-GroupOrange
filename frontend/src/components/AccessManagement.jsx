
import { useState } from "react";
import Modal from "./Modal";
import "./AccessManagement.css";

// Temporary demonstration data until consent API endpoints are ready.
// These entries do not represent actual database permissions.
const demoReferrals = [
  {
    referralId: "demo-referral-001",
    provider: "Dr. Sarah Mitchell",
    organization: "PatientPath Dev Clinic",
    status: "PENDING",
  },
  {
    referralId: "demo-referral-002",
    provider: "Dr. James Carter",
    organization: "Demo Specialty Clinic",
    status: "IN_REVIEW",
  },
  {
    referralId: "demo-referral-003",
    provider: "Dr. Emily Chen",
    organization: "Demo Medical Center",
    status: "PENDING",
  },
];

const initialConsents = [
  {
    consentId: "demo-consent-001",
    referralId: "demo-referral-001",
    isActive: true,
    grantedAt: "2026-10-20T14:00:00",
  },
];

export default function AccessManagement() {
  const [consents, setConsents] = useState(initialConsents);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReferral, setSelectedReferral] = useState("");
  const [message, setMessage] = useState("");

  const availableReferrals = demoReferrals.filter(
    (referral) =>
      !consents.some(
        (consent) =>
          consent.referralId === referral.referralId &&
          consent.isActive
      )
  );

  function handleGrantAccess(event) {
    event.preventDefault();

    if (!selectedReferral) {
      setMessage("Please select a referral.");
      return;
    }

    if (
      consents.some(
        (consent) =>
          consent.referralId === selectedReferral &&
          consent.isActive
      )
    ) {
      setMessage("Access has already been granted for this referral.");
      return;
    }

    const newConsent = {
      consentId: `demo-consent-${Date.now()}`,
      referralId: selectedReferral,
      isActive: true,
      grantedAt: new Date().toISOString(),
    };

    setConsents((previous) => [...previous, newConsent]);
    setMessage("Demo access granted successfully.");
    setSelectedReferral("");
    setIsModalOpen(false);
  }

  return (
    <section className="access-management">
      <div className="access-header">
        <div>
          <h2>Manage Record Access</h2>
          <p>
            View and manage healthcare providers who have
            access to your records.
          </p>
        </div>

        <button
          type="button"
          className="access-grant-button"
          onClick={() => {
            setMessage("");
            setIsModalOpen(true);
          }}
        >
          + Grant Access
        </button>
      </div>

      <p className="access-demo-notice">
        Demo mode — changes are temporary and are not saved
        to the database.
      </p>

      {message && (
        <p className="access-message" role="status">
          {message}
        </p>
      )}

      <h3>Providers With Access</h3>

      {consents.length === 0 ? (
        <p>No access records found.</p>
      ) : (
        <div className="access-list">
          {consents.map((consent) => {
            const referral = demoReferrals.find(
              (item) => item.referralId === consent.referralId
            );

            return (
              <div className="access-card" key={consent.consentId}>
                <div>
                  <h4>
                    {referral?.provider ?? "Unknown Provider"}
                  </h4>
                  <p>
                    {referral?.organization ??
                      "Unknown Organization"}
                  </p>
                  <p>
                    Referral: {consent.referralId}
                  </p>
                  <p>
                    Granted:{" "}
                    {new Date(
                      consent.grantedAt
                    ).toLocaleDateString()}
                  </p>
                </div>

                <span
                  className={
                    consent.isActive
                      ? "access-status active"
                      : "access-status revoked"
                  }
                >
                  {consent.isActive ? "Active" : "Revoked"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedReferral("");
          setMessage("");
        }}
        title="Grant Record Access"
      >
        <form onSubmit={handleGrantAccess}>
          <p>
            Select a referral to grant its receiving provider
            access to the associated records.
          </p>

          <label htmlFor="access-referral">
            Select Referral
          </label>

          <select
            id="access-referral"
            className="access-select"
            value={selectedReferral}
            onChange={(event) =>
              setSelectedReferral(event.target.value)
            }
            required
          >
            <option value="">Choose a referral</option>

            {availableReferrals.map((referral) => (
              <option
                key={referral.referralId}
                value={referral.referralId}
              >
                {referral.provider} — {referral.organization}
              </option>
            ))}
          </select>

          {availableReferrals.length === 0 && (
            <p>All demo referrals already have active access.</p>
          )}

          <div className="access-modal-actions">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="access-grant-button"
              disabled={availableReferrals.length === 0}
            >
              Grant Access
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
