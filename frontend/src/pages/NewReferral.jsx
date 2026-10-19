import Card from "../components/Card";
import ReferralForm from "../components/ReferralForm";

export default function NewReferral() {
  return (
    <div style={{ width: "100%", maxWidth: 600, margin: "2rem auto", padding: "0 1rem" }}>
      <Card title="New Referral" subtitle="Choose a patient, a specialist, and the records to share.">
        <ReferralForm />
      </Card>
    </div>
  );
}
