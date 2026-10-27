
import AccessManagement from "../components/AccessManagement";

export default function Portal() {
  return (
    <main>
      <h1 style={{ textAlign: "center", marginTop: "30px" }}>
        Patient Portal
      </h1>

      <AccessManagement />
    </main>
  );
}
