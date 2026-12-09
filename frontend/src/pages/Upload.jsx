import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Card from "../components/Card";
import FileUpload from "../components/FileUpload";
import { apiFetch } from "../api/client";

function formatStatus(status) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function formatSentDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function referralLabel(referral) {
  const patient = [referral.patient.firstName, referral.patient.lastName]
    .filter(Boolean)
    .join(" ");
  const parts = [
    `${patient} → ${referral.recProvider.name}`,
    formatStatus(referral.status),
  ];
  const sent = formatSentDate(referral.createdAt);
  if (sent) parts.push(`sent ${sent}`);
  return parts.join(" · ");
}

export default function Upload() {
  // Set when arriving from "Attach records" after sending a referral.
  const preselectedId = useLocation().state?.referralId;
  const [referrals, setReferrals] = useState([]);
  const [referralId, setReferralId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Records are attached to a referral after it is created (#135).
  // Only the referring provider can attach (enforced in upload.routes.js),
  // so list just the open referrals this user created.
  useEffect(() => {
    let active = true;

    Promise.all([apiFetch("/api/me"), apiFetch("/api/referrals")])
      .then(([me, data]) => {
        if (!active) return;

        const mine = data.referrals.filter(
          (r) => r.refProviderId === me.user.userId && r.status !== "COMPLETE"
        );

        setReferrals(mine);
        if (mine.some((r) => r.referralId === preselectedId)) {
          setReferralId(preselectedId);
        } else if (mine.length === 1) {
          setReferralId(mine[0].referralId);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [preselectedId]);

  return (
    <div
      className="upload-page"
      style={{
        width: "100%",
        maxWidth: 700,
        margin: "2.5rem auto",
        padding: "0 1.5rem",
        boxSizing: "border-box",
      }}
    >
      <style>
        {`
          .upload-page .pp-card-title {
            font-size: 26px;
            font-weight: 700;
            color: #102c48;
          }

          .upload-page .pp-card-content {
            padding-top: 0.75rem;
            padding-bottom: 1.5rem;
          }

          .upload-page .upload-referral {
            margin-bottom: 1.25rem;
            text-align: left;
          }

          .upload-page .upload-referral label {
            display: block;
            margin-bottom: 6px;
            color: #102c48;
            font-size: 15px;
            font-weight: 600;
          }

          .upload-page .upload-referral select {
            width: 100%;
            padding: 10px 12px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            background: #ffffff;
            color: #102c48;
            font-size: 15px;
            box-sizing: border-box;
          }
        `}
      </style>

      <Card
        title="Upload Records"
        subtitle="Attach a patient record to one of your referrals."
      >
        <div className="upload-referral">
          <label htmlFor="upload-referral-select">Referral</label>

          {loading && <p className="upload-hint">Loading your referrals...</p>}

          {!loading && error && <p className="upload-error">{error}</p>}

          {!loading && !error && referrals.length === 0 && (
            <p className="upload-hint">
              You have no open referrals.{" "}
              <Link to="/referrals/new">Create a referral</Link> first, then
              attach records to it here.
            </p>
          )}

          {!loading && !error && referrals.length > 0 && (
            <select
              id="upload-referral-select"
              value={referralId}
              onChange={(e) => setReferralId(e.target.value)}
            >
              <option value="">Select a referral</option>
              {referrals.map((r) => (
                <option key={r.referralId} value={r.referralId}>
                  {referralLabel(r)}
                </option>
              ))}
            </select>
          )}
        </div>

        <FileUpload referralId={referralId} />
      </Card>
    </div>
  );
}