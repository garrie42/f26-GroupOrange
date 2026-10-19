import { useEffect, useState } from "react";
import Button from "./Button";
import { getPatients, getProviders, getPatientRecords } from "../api/referrals";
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

export default function ReferralForm() {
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

  // Completeness check (US4): list exactly what's still missing
  const missing = [];
  if (!patientId) missing.push("a patient");
  if (!recProviderId) missing.push("a specialist");
  if (selectedRecordIds.length === 0) missing.push("at least one record");
  const isComplete = missing.length === 0;

  if (loading) return <p className="referral-hint">Loading...</p>;
  if (loadError) return <p className="referral-error">{loadError}</p>;

  return (
    <div className="referral-form">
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
              {p.firstName} · DOB {formatDateOnly(p.dob)}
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
              {p.name} · {p.organization.name} ({p.organization.type})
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
          <p className="referral-hint">No records on file for this patient.</p>
        )}

        {!recordsLoading &&
          records.map((r) => (
            <label key={r.recordId} className="referral-record">
              <input
                type="checkbox"
                checked={selectedRecordIds.includes(r.recordId)}
                onChange={() => toggleRecord(r.recordId)}
              />
              {formatFileType(r.fileType)} · uploaded {formatTimestamp(r.uploadDate)}
            </label>
          ))}
      </fieldset>

      <p className={`referral-status ${isComplete ? "referral-status--complete" : ""}`}>
        {isComplete
          ? `Package complete: ${selectedRecordIds.length} of ${records.length} records selected.`
          : `Still needed: ${missing.join(", ")}.`}
      </p>

      <div className="referral-actions">
        <Button disabled={!isComplete}>Continue to review</Button>
      </div>
    </div>
  );
}
