import { useState } from "react";
import Button from "../components/Button";
import Input from "../components/Input";
import Card from "../components/Card";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import StatusTimeline from "../components/StatusTimeline";
import SyncStatus from "../components/SyncStatus";

const sampleHistory = [
  {
    id: "status-1",
    status: "Pending",
    changedAt: "2026-10-12T09:00:00-04:00",
    changedBy: "Primary care provider",
    note: "Referral submitted with supporting records.",
  },
  {
    id: "status-2",
    status: "In Review",
    changedAt: "2026-10-12T11:30:00-04:00",
    changedBy: "Specialist office",
    note: "Referral and patient records are being reviewed.",
  },
  {
    id: "status-3",
    status: "Accepted",
    changedAt: "2026-10-13T14:15:00-04:00",
    changedBy: "Specialist office",
    note: "Referral accepted for scheduling.",
  },
  {
    id: "status-4",
    status: "Complete",
    changedAt: "2026-10-14T15:45:00-04:00",
    changedBy: "Specialist",
    note: "Consultation completed and notes returned.",
  },
];

function ComponentDemo() {
  const [modalOpen, setModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState("pending");

  return (
    <div
      style={{
        padding: "2rem",
        background: "var(--color-background)",
        minHeight: "100vh",
      }}
    >
      <h1>PatientPath Design System</h1>
      <p>Shared component preview</p>

      <Card
        title="Sync Status"
        subtitle="Preview the three synchronization states"
      >
        <SyncStatus status={syncStatus} />

        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            flexWrap: "wrap",
            marginTop: "1rem",
          }}
        >
          <Button onClick={() => setSyncStatus("syncing")}>
            Show Syncing
          </Button>

          <Button onClick={() => setSyncStatus("synced")}>
            Show Synced
          </Button>

          <Button onClick={() => setSyncStatus("pending")}>
            Show Pending
          </Button>
        </div>
      </Card>

      <br />

      <Card
        title="Buttons"
        subtitle="Primary and secondary button styles"
      >
        <div style={{ display: "flex", gap: "1rem" }}>
          <Button>Primary Button</Button>
          <Button variant="secondary">Secondary Button</Button>
        </div>
      </Card>

      <br />

      <Card title="Inputs">
        <Input
          label="Patient Name"
          name="patientName"
          placeholder="Enter patient name"
        />

        <Input
          label="Email"
          name="email"
          type="email"
          placeholder="patient@example.com"
        />
      </Card>

      <br />

      <Card title="Referral Status Badges">
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <StatusBadge status="Pending" />
          <StatusBadge status="In Review" />
          <StatusBadge status="Accepted" />
          <StatusBadge status="Complete" />
          <Badge variant="error">Escalated</Badge>
        </div>
      </Card>

      <br />

      <Card
        title="Referral Status History"
        subtitle="Sample history — dates display in your local timezone"
      >
        <StatusTimeline history={sampleHistory} />
      </Card>

      <br />

      <Card title="Modal">
        <Button onClick={() => setModalOpen(true)}>
          Open Modal
        </Button>
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Referral Details"
      >
        <p>
          This is an example PatientPath modal using the shared design system.
        </p>

        <Button onClick={() => setModalOpen(false)}>
          Close
        </Button>
      </Modal>
    </div>
  );
}

export default ComponentDemo;