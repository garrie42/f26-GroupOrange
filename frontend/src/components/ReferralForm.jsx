import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "./Button";
import ReferralReview from "./ReferralReview";
import {
  getPatients,
  getProviders,
  getPatientRecords,
  createReferral,
} from "../api/referrals";
import "./ReferralForm.css";

// Date-only values (like a birthday) are stored as midnight UTC, so format
// them in UTC or they show a day early in US time zones
function formatDateOnly(isoString) {
  return new Date(isoString).toLocaleDateString("en-US", { timeZone: "UTC" });
}

// Timestamps (like an upload time) are real moments, so show them in the
// viewer's local time
function formatTimestamp(isoString) {
  return new Date(isoString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const FILE_TYPE_LABELS = {
  "application/pdf": "PDF",
  "image/jpeg": "JPEG image",
  "image/png": "PNG image",
};

function formatFileType(mimeType) {
  return FILE_TYPE_LABELS[mimeType] || mimeType;
}

// "PENDING" -> "Pending", "IN_REVIEW" -> "In review"
function formatStatus(status) {
  const words = status.toLowerCase().replace("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function patientLabel(p) {
  return `${p.firstName} · DOB ${formatDateOnly(p.dob)}`;
}

function providerLabel(p) {
  return `${p.name} · ${p.organization.name} (${p.organization.type})`;
}

function recordLabel(r) {
  return `${formatFileType(r.fileType)} · uploaded ${formatTimestamp(r.uploadDate)}`;
}

export default function ReferralForm() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [patientId, setPatientId] = useState("");
  const [recProviderId, setRecProviderId] = useState("");

  const [records, setRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState("");
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);

  const [step, setStep] = useState("form"); // form | review | success
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdReferral, setCreatedReferral] = useState(null);

  useEffect(() => {
    Promise.all([getPatients(), getProviders()])
      .then(([patientList, providerList]) => {
        setPatients(patientList);
        setProviders(providerList);
      })
      .catch(() => setLoadError("Couldn't load patients and providers. Please refresh."))
      .finally(() => setLoading(false));
  }, []);

  // Load the selected patient's records. The "cancelled" flag stops a slow
  // response for a previous patient from overwriting the current one.
  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;

    getPatientRecords(patientId)
      .then((list) => {
        if (!cancelled) setRecords(list);
      })
      .catch(() => {
        if (!cancelled) setRecordsError("Couldn't load this patient's records.");
      })
      .finally(() => {
        if (!cancelled) setRecordsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  // Switching patients clears the old records and selection right away,
  // so a record from one patient can never stay checked for another
  function handlePatientChange(value) {
    setPatientId(value);
    setRecords([]);
    setSelectedRecordIds([]);
    setRecordsError("");
    setRecordsLoading(Boolean(value));
  }

  function toggleRecord(recordId) {
    setSelectedRecordIds((current) =>
      current.includes(recordId)
        ? current.filter((id) => id !== recordId)
        : [...current, recordId]
    );
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError("");

    try {
      const data = await createReferral({
        patientId,
        recProviderId,
        recordIds: selectedRecordIds,
      });
      setCreatedReferral(data.referral);
      setStep("success");
    } catch (err) {
      setSubmitError(err.message || "Couldn't send the referral. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function startOver() {
    setPatientId("");
    setRecProviderId("");
    setRecords([]);
    setSelectedRecordIds([]);
    setRecordsError("");
    setSubmitError("");
    setCreatedReferral(null);
    setStep("form");
  }

  // Completeness check (US4): list exactly what's still missing
  const missing = [];
  if (!patientId) missing.push("a patient");
  if (!recProviderId) missing.push("a specialist");
  const isComplete = missing.length === 0;

  const selectedPatient = patients.find((p) => p.patientId === patientId);
  const selectedProvider = providers.find((p) => p.userId === recProviderId);
  const selectedRecords = records.filter((r) => selectedRecordIds.includes(r.recordId));

  if (loading) return <p className="referral-hint">Loading...</p>;
  if (loadError) return <p className="referral-error">{loadError}</p>;

  if (step === "success") {
    return (
      <div className="referral-success">
        <p className="referral-success-title">Referral sent</p>
        <p className="referral-hint">
          {selectedPatient.firstName} was referred to {selectedProvider.name}
          {selectedRecords.length > 0
            ? ` with ${selectedRecords.length} ${selectedRecords.length === 1 ? "record" : "records"}`
            : ""}
                    . Status: {formatStatus(createdReferral.status)}.
        </p>
        <div className="referral-actions">
          <Button
            onClick={() =>
              navigate("/upload", {
                state: { referralId: createdReferral.referralId },
              })
            }
          >
            Attach records
          </Button>
          <Button variant="secondary" onClick={startOver}>
            Create another referral
          </Button>
        </div>
      </div>
    );
  }

  if (step === "review") {
    return (
      <>
      <p className="referral-step">Step 2 of 2: Review and send</p>
      <ReferralReview
        patientLabel={patientLabel(selectedPatient)}
        providerLabel={providerLabel(selectedProvider)}
        records={selectedRecords.map((r) => ({ id: r.recordId, label: recordLabel(r) }))}
        submitting={submitting}
        error={submitError}
        onBack={() => {
          setSubmitError("");
          setStep("form");
        }}
        onSubmit={handleSubmit}
      />
      </>
    );
  }

  return (
    <div className="referral-form">
      <p className="referral-step">Step 1 of 2: Patient and specialist</p>
      <label className="referral-label">
        Patient
        <select
          className="referral-select"
          value={patientId}
          onChange={(event) => handlePatientChange(event.target.value)}
        >
          <option value="">Select a patient</option>
          {patients.map((p) => (
            <option key={p.patientId} value={p.patientId}>
              {patientLabel(p)}
            </option>
          ))}
        </select>
      </label>

      <label className="referral-label">
        Referring to
        <select
          className="referral-select"
          value={recProviderId}
          onChange={(event) => setRecProviderId(event.target.value)}
        >
          <option value="">Select a specialist</option>
          {providers.map((p) => (
            <option key={p.userId} value={p.userId}>
              {providerLabel(p)}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="referral-records">
        <legend className="referral-legend">Records to share</legend>

        {!patientId && (
          <p className="referral-hint">Select a patient to see their records.</p>
        )}
        {patientId && recordsLoading && (
          <p className="referral-hint">Loading records...</p>
        )}
        {recordsError && <p className="referral-error">{recordsError}</p>}
        {patientId && !recordsLoading && !recordsError && records.length === 0 && (
          <p className="referral-hint">No records on file yet. You can attach records after the referral is created.</p>
        )}

        {!recordsLoading &&
          records.map((r) => (
            <label key={r.recordId} className="referral-record">
              <input
                type="checkbox"
                checked={selectedRecordIds.includes(r.recordId)}
                onChange={() => toggleRecord(r.recordId)}
              />
              {recordLabel(r)}
            </label>
          ))}
      </fieldset>

      <p className={`referral-status ${isComplete ? "referral-status--complete" : ""}`}>
        {!isComplete
          ? `Still needed: ${missing.join(", ")}.`
          : selectedRecordIds.length > 0
            ? `Package complete: ${selectedRecordIds.length} of ${records.length} records selected.`
            : "Ready to send. Records can be attached after the referral is created."}
      </p>

      <div className="referral-actions">
        <Button disabled={!isComplete} onClick={() => setStep("review")}>
          Continue to review
        </Button>
      </div>
    </div>
  );
}
