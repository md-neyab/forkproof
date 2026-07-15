/**
 * Forkproof — Forgot Password Page (/forgot-password)
 * PRD §3.4: Email input, always shows same confirmation message (security best practice)
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./Auth.css";

export default function ForgotPassword() {
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await resetPassword(email);
    } catch (_err) {
      // Swallow error — always show same message for security (don't reveal if email exists)
    } finally {
      setLoading(false);
      setSubmitted(true); // Always show success message regardless
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="auth-back-link">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        Back to Home
      </Link>

      <div className="auth-container">
        {/* Logo */}
        <div className="auth-logo">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="8" fill="#10B981" fillOpacity="0.15" />
            <path d="M16 6L10 12H14V20H18V12H22L16 6Z" fill="#10B981" />
            <path d="M10 22H22V26H10V22Z" fill="#10B981" fillOpacity="0.5" />
          </svg>
          <h1>Forkproof</h1>
        </div>

        {/* Card */}
        <div className="card auth-card animate-fade-in">
          <div className="auth-card-header">
            <h2>Reset your password</h2>
            <p>We'll send you a link to reset it</p>
          </div>

          <div className="auth-card-body">
            {/* Always same message after submit — PRD security requirement */}
            {submitted ? (
              <div className="auth-success" role="status">
                If this email is registered, a password reset link has been sent.
                Please check your inbox (and spam folder).
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                {error && <div className="auth-error" role="alert">{error}</div>}

                <div className="auth-field">
                  <label className="auth-label" htmlFor="forgot-email">Email</label>
                  <input
                    id="forgot-email"
                    className="input"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    autoFocus
                  />
                </div>

                <button
                  id="forgot-submit-btn"
                  type="submit"
                  className="btn btn-primary auth-submit"
                  disabled={loading}
                >
                  {loading ? (
                    <><span className="auth-spinner" /> Sending...</>
                  ) : (
                    "Send Reset Link"
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="auth-footer">
          Remember your password?{" "}
          <Link to="/login">Back to login</Link>
        </p>
      </div>
    </div>
  );
}
