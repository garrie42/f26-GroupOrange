import Card from "../components/Card";
import FileUpload from "../components/FileUpload";

export default function Upload() {
  return (
    <div style={{ maxWidth: 560, margin: "2rem auto", padding: "0 1rem" }}>
      <Card title="Upload Records" subtitle="Share a patient record securely.">
        <FileUpload />
      </Card>
    </div>
  );
}
