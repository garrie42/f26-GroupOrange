
import { useEffect, useState } from "react";
import Modal from "./Modal";
import { getConsentOverview, grantConsent, revokeConsent } from "../api/consents";
import "./AccessManagement.css";

// "IN_REVIEW" -> "In Review"
function statusLabel(status) {
  if (!status) return "Unknown";

  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function referralStatusClass(status) {
  const normalized = String(status || "").toUpperCase();

  if (normalized === "PENDING") return "pending";
  if (normalized === "IN_REVIEW") return "in-review";
  if (normalized === "ACCEPTED" || normalized === "APPROVED") {
    return "approved";
  }
  if (normalized === "COMPLETE" || normalized === "COMPLETED") return "completed";
  if (normalized === "REJECTED" || normalized === "DENIED") {
    return "rejected";
  }
  if (normalized === "CANCELLED" || normalized === "CANCELED") {
    return "cancelled";
  }

  return "neutral";
}

function formatDate(isoString) {
  return isoString ? new Date(isoString).toLocaleDateString() : "—";
}

function providerLabel(referral) {
  if (!referral) return "Unknown provider";

  return `${referral.recProvider.name} — ${referral.recProvider.organization.name}`;
}

const revokeButtonStyle = {
  padding: "10px 16px",
  borderRadius: "8px",
  border: "none",
  background: "#dc2626",
  color: "#ffffff",
  fontWeight: "700",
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

  // Revoke confirmation (#44)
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

  // Referrals without active consent can be granted access.
  const availableReferrals = referrals.filter(
    (referral) =>
      !consents.some(
        (consent) =>
          consent.referralId === referral.referralId && consent.isActive
      )
  );

  // Count unique providers with active access.
  const activeProviderCount = new Set(
    consents
      .filter((consent) => consent.isActive)
      .map((consent) => {
        const referral = referralById[consent.referralId];
        const provider = referral?.recProvider;

        if (!provider) return null;

        return (
          provider.userId ??
          provider.providerId ??
          `${provider.name}|${provider.organization?.name ?? ""}`
        );
      })
      .filter(Boolean)
  ).size;

  function openGrant(referralId = "") {
    setMessage("");
    setModalError("");
    setSelectedReferral(referralId);
    setIsGrantOpen(true);
  }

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

  const revokeReferral = revokeTarget
    ? referralById[revokeTarget.referralId]
    : null;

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
            onClick={() => openGrant()}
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

      {!loadError && (
        <div className="access-section-heading">
          <h3 className="access-section-title">
            Providers With Access
          </h3>

          {!loading && (
            <span className="access-provider-count">
              {activeProviderCount} Active{" "}
              {activeProviderCount === 1 ? "Provider" : "Providers"}
            </span>
          )}
        </div>
      )}

      {loading ? (
        <p>Loading access records…</p>
      ) : !loadError && consents.length === 0 ? (
        <p>You haven't granted any providers access yet.</p>
      ) : !loadError ? (
        <div className="access-table-container">
          <table className="access-table">
            <thead>
              <tr>
                <th scope="col">Provider</th>
                <th scope="col">Organization</th>
                <th scope="col">Clinic Type</th>
                <th scope="col">Referral Status</th>
                <th scope="col">Granted</th>
                <th scope="col">Access</th>
                <th scope="col">Action</th>
              </tr>
            </thead>

            <tbody>
              {consents.map((consent) => {
                const referral = referralById[consent.referralId];

                const canGrant =
                  !consent.isActive &&
                  availableReferrals.some(
                    (item) => item.referralId === consent.referralId
                  );

                return (
                  <tr key={consent.consentId}>
                    <td className="access-provider-name">
                      {referral?.recProvider.name ?? "Unknown provider"}
                    </td>

                    <td>
                      {referral?.recProvider.organization.name ??
                        "Unknown organization"}
                    </td>

                    <td>
                      {referral?.recProvider.organization.type ?? "—"}
                    </td>

                    <td>
                      {referral ? (
                        <span
                          className={`access-referral-status ${referralStatusClass(
                            referral.status
                          )}`}
                        >
                          {statusLabel(referral.status)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td>
                      {formatDate(consent.grantedAt)}
                    </td>

                    <td>
                      <span
                        className={
                          consent.isActive
                            ? "access-status active"
                            : "access-status revoked"
                        }
                      >
                        {consent.isActive ? "Active" : "Revoked"}
                      </span>
                    </td>

                    <td className="access-action-cell">
                      {consent.isActive ? (
                        <button
                          type="button"
                          className="access-revoke-button"
                          style={revokeButtonStyle}
                          onClick={() => {
                            setMessage("");
                            setModalError("");
                            setRevokeTarget(consent);
                          }}
                        >
                          Revoke Access
                        </button>
                      ) : canGrant ? (
                        <button
                          type="button"
                          className="access-regrant-button"
                          onClick={() => openGrant(consent.referralId)}
                        >
                          Grant Access
                        </button>
                      ) : (
                        <span className="access-no-action">
                          Unavailable
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {!loading && !loadError && (
        <div className="access-security-note">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span>
            Manage which healthcare providers can access your shared records.
          </span>
        </div>
      )}

      {/* Grant access (#43) */}
      <Modal
        isOpen={isGrantOpen}
        onClose={closeGrant}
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
            onChange={(event) => setSelectedReferral(event.target.value)}
            required
          >
            <option value="">Choose a referral</option>

            {availableReferrals.map((referral) => (
              <option
                key={referral.referralId}
                value={referral.referralId}
              >
                {providerLabel(referral)} · referred{" "}
                {formatDate(referral.createdAt)}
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

          {modalError && (
            <p className="access-error" role="alert">
              {modalError}
            </p>
          )}

          <div className="access-modal-actions">
            <button
              type="button"
              onClick={closeGrant}
              disabled={saving}
            >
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

      {/* Revoke access confirmation (#44) */}
      <Modal
        isOpen={!!revokeTarget}
        onClose={closeRevoke}
        title="Revoke Record Access?"
      >
        <p>
          <strong>{providerLabel(revokeReferral)}</strong> will no longer
          be able to view the records shared with this referral.
        </p>

        <p>
          Any access they currently have ends immediately. You can grant
          access again later if you change your mind.
        </p>

        {modalError && (
          <p className="access-error" role="alert">
            {modalError}
          </p>
        )}

        <div className="access-modal-actions">
          <button
            type="button"
            onClick={closeRevoke}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleRevokeAccess}
            disabled={saving}
            style={{
              ...revokeButtonStyle,
              background: "#dc2626",
              color: "white",
            }}
          >
            {saving ? "Revoking…" : "Revoke Access"}
          </button>
        </div>
      </Modal>
    </section>
  );
}
