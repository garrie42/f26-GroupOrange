
import Card from "../components/Card";
import FileUpload from "../components/FileUpload";

export default function Upload() {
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
            padding-top: 1.5rem;
            padding-bottom: 1.5rem;
          }
        `}
      </style>

      <Card
        title="Upload Records"
        subtitle="Share a patient record securely."
      >
        <FileUpload />
      </Card>
    </div>
  );
}
