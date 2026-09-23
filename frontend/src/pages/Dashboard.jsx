import "../styles/design-system.css";
import "./Dashboard.css";

export default function Dashboard() {
  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <h2>PatientPath</h2>
          <span>Provider Portal</span>
        </div>

        <nav className="dashboard-nav">
          <a href="#/dashboard" className="dashboard-nav-item active">
            Dashboard
          </a>
          <a href="#/dashboard" className="dashboard-nav-item">
            Referrals
          </a>
          <a href="#/dashboard" className="dashboard-nav-item">
            Patient Records
          </a>
          <a href="#/dashboard" className="dashboard-nav-item">
            Messages
          </a>
        </nav>

        <div className="dashboard-sidebar-footer">
          <p>Provider Account</p>
          <span>Sign Out</span>
        </div>
      </aside>

      {/* Main dashboard area */}
      <div className="dashboard-content">
        {/* Top Navigation */}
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
          {/* Overview */}
          <section>
            <h2 className="dashboard-section-title">Overview</h2>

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

          {/* Placeholder Widgets */}
          <section className="dashboard-widgets">
            <div className="dashboard-card widget-card">
              <div className="widget-header">
                <div>
                  <h2>Recent Referrals</h2>
                  <p>Track recent patient referral activity.</p>
                </div>

                <button className="dashboard-link-button">
                  View All
                </button>
              </div>

              <div className="placeholder-list">
                <div className="placeholder-row">
                  <div>
                    <strong>Referral #001</strong>
                    <span>Specialist referral</span>
                  </div>
                  <span className="status-badge status-pending">Pending</span>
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

            <div className="dashboard-card widget-card">
              <div className="widget-header">
                <div>
                  <h2>Patient Records</h2>
                  <p>Recently shared patient documentation.</p>
                </div>

                <button className="dashboard-link-button">
                  View All
                </button>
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