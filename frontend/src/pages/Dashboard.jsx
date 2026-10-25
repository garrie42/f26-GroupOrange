import { useState } from "react";
import "../styles/design-system.css";
import "./Dashboard.css";
import ReferralHistory from "../components/ReferralHistory";

export default function Dashboard() {
  const [activeSection, setActiveSection] = useState("overview");

  function navigateTo(sectionId) {
    setActiveSection(sectionId);

    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const navigation = [
    { id: "overview", label: "Dashboard" },
    { id: "referral-history", label: "Referral History" },
    { id: "recent-referrals", label: "Referrals" },
    { id: "patient-records", label: "Patient Records" },
  ];

  const sectionStyle = { scrollMarginTop: "24px" };

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <h2>PatientPath</h2>
          <span>Provider Portal</span>
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard sections">
          {navigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`dashboard-nav-item ${
                activeSection === item.id ? "active" : ""
              }`}
              aria-current={
                activeSection === item.id ? "location" : undefined
              }
              onClick={() => navigateTo(item.id)}
              style={{
                font: "inherit",
                textAlign: "left",
                cursor: "pointer",
                border: 0,
                width: "100%",
                ...(activeSection !== item.id
                  ? { background: "transparent" }
                  : {}),
              }}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            className="dashboard-nav-item"
            disabled
            style={{
              font: "inherit",
              textAlign: "left",
              border: 0,
              background: "transparent",
              opacity: 0.5,
              cursor: "not-allowed",
              width: "100%",
            }}
          >
            Messages — Coming Soon
          </button>
        </nav>

        <div className="dashboard-sidebar-footer">
          <p>Provider Account</p>
          <span>Development Session</span>
        </div>
      </aside>

      {/* Main dashboard area */}
      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1>Provider Dashboard</h1>
            <p>Manage patient referrals and shared medical records.</p>
          </div>

          <div className="dashboard-profile">
            <div className="profile-avatar">DR</div>
            <div>
              <strong>Provider</strong>
              <span>Primary Care</span>
            </div>
          </div>
        </header>

        <main className="dashboard-main">
          {/* Overview: sample totals until connected to the API */}
          <section id="overview" style={sectionStyle}>
            <h2 className="dashboard-section-title">Overview</h2>
            <p>Sample totals — not connected to live referral data.</p>

            <div className="dashboard-stats">
              <div className="dashboard-card stat-card">
                <span className="stat-label">Active Referrals</span>
                <strong className="stat-number">12</strong>
                <span className="stat-description">
                  Referrals currently in progress
                </span>
              </div>

              <div className="dashboard-card stat-card">
                <span className="stat-label">Pending Review</span>
                <strong className="stat-number">4</strong>
                <span className="stat-description">
                  Referrals waiting for review
                </span>
              </div>

              <div className="dashboard-card stat-card">
                <span className="stat-label">Shared Records</span>
                <strong className="stat-number">18</strong>
                <span className="stat-description">
                  Patient records available to you
                </span>
              </div>
            </div>
          </section>

          {/* Live referral history */}
          <div id="referral-history" style={sectionStyle}>
            <ReferralHistory />
          </div>

          {/* Sample widgets */}
          <section className="dashboard-widgets">
            <div
              id="recent-referrals"
              className="dashboard-card widget-card"
              style={sectionStyle}
            >
              <div className="widget-header">
                <div>
                  <h2>Recent Referrals</h2>
                  <p>Sample referrals — see Referral History for live data.</p>
                </div>

                <button
                  type="button"
                  className="dashboard-link-button"
                  onClick={() => navigateTo("referral-history")}
                >
                  View Live History
                </button>
              </div>

              <div className="placeholder-list">
                <div className="placeholder-row">
                  <div>
                    <strong>Referral #001</strong>
                    <span>Specialist referral</span>
                  </div>
                  <span className="status-badge status-pending">
                    Pending
                  </span>
                </div>

                <div className="placeholder-row">
                  <div>
                    <strong>Referral #002</strong>
                    <span>Cardiology referral</span>
                  </div>
                  <span className="status-badge status-review">
                    In Review
                  </span>
                </div>

                <div className="placeholder-row">
                  <div>
                    <strong>Referral #003</strong>
                    <span>Orthopedic referral</span>
                  </div>
                  <span className="status-badge status-complete">
                    Complete
                  </span>
                </div>
              </div>
            </div>

            <div
              id="patient-records"
              className="dashboard-card widget-card"
              style={sectionStyle}
            >
              <div className="widget-header">
                <div>
                  <h2>Patient Records</h2>
                  <p>Sample records — document access is not connected yet.</p>
                </div>
              </div>

              <div className="placeholder-list">
                <div className="placeholder-row">
                  <div>
                    <strong>Medical Record</strong>
                    <span>Shared today</span>
                  </div>
                  <span className="record-type">PDF</span>
                </div>

                <div className="placeholder-row">
                  <div>
                    <strong>Lab Results</strong>
                    <span>Shared yesterday</span>
                  </div>
                  <span className="record-type">PDF</span>
                </div>

                <div className="placeholder-row">
                  <div>
                    <strong>Visit Summary</strong>
                    <span>Shared 2 days ago</span>
                  </div>
                  <span className="record-type">PDF</span>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}