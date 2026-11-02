import { useEffect, useState } from "react";
import Modal from "./Modal";
import { getConsentOverview, grantConsent, revokeConsent } from "../api/consents";
import "./AccessManagement.css";

// "IN_REVIEW" -> "In Review"
function statusLabel(status) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString();
}

function providerLabel(referral) {
  if (!referral) return "Unknown provider";
  return `${referral.recProvider.name} — ${referral.recProvider.organization.name}`;
}

const revokeButtonStyle = {
  marginTop: "8px",
  padding: "6px 12px",
  borderRadius: "6px",
  border: "1px solid #dc2626",
  background: "white",
  color: "#b91c1c",
  cursor: "pointer",
};

export default function AccessManagement() {
  const [referrals, setReferrals] = useState([]);
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");

  // Grant modal (#43)
  const [isGrantOpen, setIsGrantOpen] = useState(false);
  const [selectedReferral, setSelectedReferral] = useState("");

  // Revoke confirmation (#44): the consent being revoked, or null
  const [revokeTarget, setRevokeTarget] = useState(null);

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  async function load() {
    try {
      const data = await getConsentOverview();
      setReferrals(data.referrals);
      setConsents(data.consents);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load the initial consent overview through request callbacks to resolve the effect lint error. Cleanup prevents updates after unmounting.
  // Keep load() for refreshing the list after granting or revoking consent.
  useEffect(() => {
    let active = true;

    getConsentOverview()
      .then((data) => {
        if (!active) return;

        setReferrals(data.referrals);
        setConsents(data.consents);
        setLoadError("");
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const referralById = Object.fromEntries(
    referrals.map((referral) => [referral.referralId, referral])
  );

  // Referrals that don't already have active consent can be granted.
  const availableReferrals = referrals.filter(
    (referral) =>
      !consents.some(
        (consent) => consent.referralId === referral.referralId && consent.isActive
      )
  );

  function closeGrant() {
    setIsGrantOpen(false);
    setSelectedReferral("");
    setModalError("");
  }

  function closeRevoke() {
    setRevokeTarget(null);
    setModalError("");
  }

  async function handleGrantAccess(event) {
    event.preventDefault();

    if (!selectedReferral) {
      setModalError("Please select a referral.");
      return;
    }

    setSaving(true);
    setModalError("");

    try {
      await grantConsent(selectedReferral);
      const referral = referralById[selectedReferral];
      closeGrant();
      setMessage(`Access granted to ${providerLabel(referral)}.`);
      await load();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeAccess() {
    if (!revokeTarget) return;

    setSaving(true);
    setModalError("");

    try {
      const result = await revokeConsent(revokeTarget.consentId);
      const referral = referralById[revokeTarget.referralId];
      closeRevoke();
      setMessage(
        result.awsPendingPropagation
          ? `Access revoked for ${providerLabel(referral)}. Cloud storage access may take a few seconds to end.`
          : `Access revoked for ${providerLabel(referral)}.`
      );
      await load();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const revokeReferral = revokeTarget ? referralById[revokeTarget.referralId] : null;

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
        {!loadError && (
          <button
            type="button"
            className="access-grant-button"
            disabled={loading}
            onClick={() => {
              setMessage("");
              setModalError("");
              setIsGrantOpen(true);
            }}
          >
            + Grant Access
          </button>
        )}
      </div>

      {message && (
        <p className="access-message" role="status">
          {message}
        </p>
      )}

      {loadError && (
        <p className="access-error" role="alert">
          {loadError}
        </p>
      )}

      {!loadError && <h3>Providers With Access</h3>}
      {loading ? (
        <p>Loading access records…</p>
      ) : !loadError && consents.length === 0 ? (
        <p>You haven't granted any providers access yet.</p>
      ) : (
        <div className="access-list">
          {consents.map((consent) => {
            const referral = referralById[consent.referralId];

            return (
              <div className="access-card" key={consent.consentId}>
                <div>
                  <h4>{referral?.recProvider.name ?? "Unknown provider"}</h4>
                  <p>
                    {referral
                      ? `${referral.recProvider.organization.name} (${referral.recProvider.organization.type})`
                      : "Unknown organization"}
                  </p>
                  {referral && <p>Referral status: {statusLabel(referral.status)}</p>}
                  <p>Granted: {formatDate(consent.grantedAt)}</p>
                  {consent.revokedAt && <p>Revoked: {formatDate(consent.revokedAt)}</p>}

                  {consent.isActive && (
                    <button
                      type="button"
                      style={revokeButtonStyle}
                      onClick={() => {
                        setMessage("");
                        setModalError("");
                        setRevokeTarget(consent);
                      }}
                    >
                      Revoke Access
                    </button>
                  )}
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

      {/* Grant access (#43) */}
      <Modal isOpen={isGrantOpen} onClose={closeGrant} title="Grant Record Access">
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
            onChange={(event) => setSelectedReferral(event.target.value)}
            required
          >
            <option value="">Choose a referral</option>

            {availableReferrals.map((referral) => (
              <option key={referral.referralId} value={referral.referralId}>
                {providerLabel(referral)} · referred {formatDate(referral.createdAt)}
              </option>
            ))}
          </select>

          {availableReferrals.length === 0 && (
            <p>
              {referrals.length === 0
                ? "You don't have any referrals yet."
                : "Every referral already has active access."}
            </p>
          )}

          {modalError && <p className="access-error" role="alert">{modalError}</p>}

          <div className="access-modal-actions">
            <button type="button" onClick={closeGrant} disabled={saving}>
              Cancel
            </button>

            <button
              type="submit"
              className="access-grant-button"
              disabled={saving || availableReferrals.length === 0}
            >
              {saving ? "Granting…" : "Grant Access"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Revoke access with confirmation (#44) */}
      <Modal isOpen={!!revokeTarget} onClose={closeRevoke} title="Revoke Record Access?">
        <p>
          <strong>{providerLabel(revokeReferral)}</strong> will no longer be able
          to view the records shared with this referral.
        </p>
        <p>
          Any access they currently have ends immediately. You can grant
          access again later if you change your mind.
        </p>

        {modalError && <p className="access-error" role="alert">{modalError}</p>}

        <div className="access-modal-actions">
          <button type="button" onClick={closeRevoke} disabled={saving}>
            Cancel
          </button>

          <button
            type="button"
            onClick={handleRevokeAccess}
            disabled={saving}
            style={{ ...revokeButtonStyle, marginTop: 0, background: "#dc2626", color: "white" }}
          >
            {saving ? "Revoking…" : "Revoke Access"}
          </button>
        </div>
      </Modal>
    </section>
  );
}