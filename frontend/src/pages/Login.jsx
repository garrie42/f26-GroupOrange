
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import patientPathLogo from "../assets/patientpath logo.png";
import "./Login.css";

export default function Login({ onLoginSuccess, getLandingPage }) {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // MFA state
  const [step, setStep] = useState("login");
  const [totpCode, setTotpCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");

  // Role-based redirect destination
  const [destination, setDestination] = useState(null);

  // Redirect 2 seconds after successful authentication.
  useEffect(() => {
    if (!destination) return;

    const timer = setTimeout(() => {
      navigate(destination, { replace: true });
    }, 2000);

    return () => clearTimeout(timer);
  }, [destination, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Unable to sign in.");
        return;
      }

      // MFA is already configured for this account.
      if (data.mfaRequired) {
        setStep("verify-mfa");
        return;
      }

      // MFA has not been configured yet.
      const totpResponse = await fetch("/api/auth/generate-totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
        }),
      });

      const totpData = await totpResponse.json();

      if (!totpResponse.ok) {
        setError(totpData.message || "Unable to set up MFA.");
        return;
      }

      setMfaSecret(totpData.secret);
      setStep("setup-mfa");
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyTotp(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/verify-totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          token: totpCode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Unable to verify MFA code.");
        return;
      }

      // MFA verification succeeded.
      setStep("success");

      // Load the user before deciding where to redirect.
      const authenticatedUser = await onLoginSuccess?.(email);

      if (!authenticatedUser) {
        setStep("verify-mfa");
        setError(
          "MFA succeeded, but your account could not be loaded. Please try again."
        );
        return;
      }

      setDestination(getLandingPage(authenticatedUser));
    } catch {
      setError("Unable to load your account. Please try again.");
      setStep("verify-mfa");
    } finally {
      setLoading(false);
    }
  }

  function continueNow() {
    if (destination) {
      navigate(destination, { replace: true });
    }
  }

  if (step === "success") {
    return (
      <div className="login-page">
        <Card
          title="Sign in successful"
          subtitle="Your identity has been verified."
          className="login-card"
        >
          <p className="login-message">
            MFA verified successfully.
          </p>

          <p>
            {destination
              ? "Redirecting you..."
              : "Loading your account..."}
          </p>

          {destination && (
            <div className="login-actions">
              <Button type="button" onClick={continueNow}>
                Continue Now
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  if (step === "setup-mfa") {
    return (
      <div className="login-page">
        <Card
          title="Set up MFA"
          subtitle="Add PatientPath to your authenticator app."
          className="login-card"
        >
          <p className="mfa-instructions">
            Enter this setup key into your authenticator app:
          </p>

          <p className="mfa-secret">{mfaSecret}</p>

          <p className="mfa-instructions">
            After adding the account, enter the 6-digit code from your
            authenticator app.
          </p>

          <form onSubmit={handleVerifyTotp}>
            <Input
              label="Authentication Code"
              type="text"
              name="totpCode"
              value={totpCode}
              onChange={(event) => setTotpCode(event.target.value)}
              placeholder="Enter 6-digit code"
              required
            />

            {error && <p className="login-error">{error}</p>}

            <div className="login-actions">
              <Button type="submit" disabled={loading}>
                {loading ? "Verifying..." : "Verify Code"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  if (step === "verify-mfa") {
    return (
      <div className="login-page">
        <Card
          title="MFA Verification"
          subtitle="Enter the code from your authenticator app."
          className="login-card"
        >
          <form onSubmit={handleVerifyTotp}>
            <Input
              label="Authentication Code"
              type="text"
              name="totpCode"
              value={totpCode}
              onChange={(event) => setTotpCode(event.target.value)}
              placeholder="Enter 6-digit code"
              required
            />

            {error && <p className="login-error">{error}</p>}

            <div className="login-actions">
              <Button type="submit" disabled={loading}>
                {loading ? "Verifying..." : "Verify Code"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="login-page">
      <div className="login-branding">
        <img
          src={patientPathLogo}
          alt="PatientPath - From Fax to Fast: Modernizing Medical Record Exchange"
          className="login-logo"
        />
      </div>

      <Card
        title="Sign in to PatientPath"
        subtitle="Enter your account information to continue."
        className="login-card"
      >
        <form onSubmit={handleSubmit}>
          <Input
            label="Email"
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            required
          />

          {error && <p className="login-error">{error}</p>}

          <div className="login-actions">
            <Button type="submit" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
