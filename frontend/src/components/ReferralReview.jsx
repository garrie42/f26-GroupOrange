import Button from "./Button";

// Display only: the parent ReferralForm owns all the data, so going
// back keeps every selection.
export default function ReferralReview({
  patientLabel,
  providerLabel,
  records,
  submitting,
  error,
  onBack,
  onSubmit,
}) {
  return (
    <div className="referral-form">
      <dl className="referral-summary">
        <div>
          <dt>Patient</dt>
          <dd>{patientLabel}</dd>
        </div>
        <div>
          <dt>Referring to</dt>
          <dd>{providerLabel}</dd>
        </div>
        <div>
          <dt>Records to share ({records.length})</dt>
          <dd>
            <ul>
              {records.map((r) => (
                <li key={r.id}>{r.label}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>

      {error && <p className="referral-error">{error}</p>}

      <div className="referral-actions referral-actions--split">
        <Button onClick={onBack} disabled={submitting}>
          Back
        </Button>
        <Button onClick={onSubmit} disabled={submitting}>
          {submitting ? "Sending..." : error ? "Try again" : "Send referral"}
        </Button>
      </div>
    </div>
  );
}
