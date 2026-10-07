import { useState } from "react";
import Button from "../components/Button";
import Card from "../components/Card";
import Input from "../components/Input";
import "./Login.css";

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // MFA state
  const [step, setStep] = useState("login");
  const [totpCode, setTotpCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");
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

      // MFA is already set up for this account.
      if (data.mfaRequired) {
        setStep("verify-mfa");
        return;
      }

      // MFA has not been set up yet.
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
    setMessage("");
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

      setMessage("MFA verified successfully.");
      onLoginSuccess?.(email);
      setStep("success");
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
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
          <p className="login-message">MFA verified successfully.</p>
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
          {message && <p className="login-message">{message}</p>}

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