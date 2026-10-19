import { useEffect, useState } from "react";
import { getPatients, getProviders } from "../api/referrals";
import "./ReferralForm.css";

// timeZone UTC keeps a date-only value like 1957-01-14 from showing as
// Jan 13 in US time zones
function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString("en-US", { timeZone: "UTC" });
}

export default function ReferralForm() {
  const [patients, setPatients] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [patientId, setPatientId] = useState("");
  const [recProviderId, setRecProviderId] = useState("");

  useEffect(() => {
    Promise.all([getPatients(), getProviders()])
      .then(([patientList, providerList]) => {
        setPatients(patientList);
        setProviders(providerList);
      })
      .catch(() => setLoadError("Couldn't load patients and providers. Please refresh."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="referral-hint">Loading...</p>;
  if (loadError) return <p className="referral-error">{loadError}</p>;

  return (
    <div className="referral-form">
      <label className="referral-label">
        Patient
        <select
          className="referral-select"
          value={patientId}
          onChange={(event) => setPatientId(event.target.value)}
        >
          <option value="">Select a patient</option>
          {patients.map((p) => (
            <option key={p.patientId} value={p.patientId}>
              {p.firstName} · DOB {formatDate(p.dob)}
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
    </div>
  );
}
