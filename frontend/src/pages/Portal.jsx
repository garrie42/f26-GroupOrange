
import { useState } from "react";
import AccessManagement from "../components/AccessManagement";
import PatientRecords from "../components/PatientRecords";
import PatientActivity from "../components/PatientActivity";
import "./Portal.css";
import ReferralTracker from "../components/ReferralTracker"; 


export default function Portal() {
  const [activeTab, setActiveTab] = useState("records");

  const tabs = [
    { id: "records", label: "My Records" },
    { id: "activity", label: "Activity & History" },
    { id: "access", label: "Manage Access" },
    { id: "status", label: "Referral Status" },
  ];

  return (
    <main className="patient-portal">
      <header className="portal-header">
        <h1>Patient Portal</h1>
        <p>
          View your shared records, track activity, and
          manage who has access to your information.
        </p>
      </header>

      <nav className="portal-tabs" aria-label="Patient portal sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? "active" : ""}
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="portal-content">
        {activeTab === "records" && <PatientRecords />}
        {activeTab === "activity" && <PatientActivity />}
        {activeTab === "access" && <AccessManagement />}
        {activeTab === "status" && <ReferralTracker />}
      </div>
    </main>
  );
}
