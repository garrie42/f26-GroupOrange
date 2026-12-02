import ReferralHistory from "../components/ReferralHistory";

export default function Dashboard({ user }) {
  const isSpecialist =
    user?.role === "PROVIDER" &&
    user?.organizationType?.trim().toLowerCase() === "specialty clinic";

  return (
    <main>
      <h1 className="page-title">
        {isSpecialist ? "Specialist Dashboard" : "Provider Dashboard"}
      </h1>
      <ReferralHistory />
    </main>
  );
}
