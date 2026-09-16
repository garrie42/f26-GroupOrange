import { useState } from "react";
import Button from "../components/Button";
import Input from "../components/Input";
import Card from "../components/Card";
import Badge from "../components/Badge";
import Modal from "../components/Modal";

function ComponentDemo() {
  const [modalOpen, setModalOpen] = useState(false);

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
          <Badge variant="warning">Pending</Badge>
          <Badge variant="info">In Review</Badge>
          <Badge variant="success">Accepted</Badge>
          <Badge variant="neutral">Complete</Badge>
          <Badge variant="error">Escalated</Badge>
        </div>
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