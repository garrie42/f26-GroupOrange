
import Card from "../components/Card";
import ReferralForm from "../components/ReferralForm";

export default function NewReferral() {
  return (
    <div
      className="new-referral-page"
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
          .new-referral-page .pp-card-title {
            font-size: 26px;
            font-weight: 700;
            color: #102c48;
          }
        `}
      </style>

      <Card
        title="New Referral"
        subtitle="Choose a patient and a specialist. You can attach records after the referral is sent."
      >
        <ReferralForm />
      </Card>
    </div>
  );
}
