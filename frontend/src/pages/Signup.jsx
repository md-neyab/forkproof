/**
 * Forkproof — Signup Page (/signup)
 * PRD §3.2: Email, Password, Confirm Password — validates then calls Supabase signUp
 */

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./Auth.css";

export default function Signup() {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  function validate() {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      errors.email = "Please enter a valid email address";
    }
    if (password.length < 6) {
      errors.password = "Password must be at least 6 characters";
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setGlobalError("");
    setFieldErrors({});

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      const data = await signUp(email, password);
      
      // Supabase security feature: if the email already exists, it returns a fake user 
      // object with an empty identities array to prevent email enumeration.
      if (data?.user?.identities?.length === 0) {
        throw new Error("This email is already registered. Please login instead.");
      }
      
      // FUTURE: If email verification is turned back ON in Supabase, uncomment this block
      // and comment out the navigate() below to handle the verification state.
      /*
      if (!data?.session) {
        setGlobalError("Account created! Please check your email to verify your account before logging in.");
        setLoading(false);
        return;
      }
      */
      
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setGlobalError(err.message || "Could not create account. Please try again.");
    } finally {
      setLoading(false);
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
            <h2>Create your account</h2>
            <p>Start building your AI provenance trail</p>
          </div>

          <form className="auth-card-body" onSubmit={handleSubmit} noValidate>
            {/* Global error */}
            {globalError && (
              <div className="auth-error" role="alert">{globalError}</div>
            )}

            {/* Email */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-email">Email</label>
              <input
                id="signup-email"
                className="input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoFocus
              />
              {fieldErrors.email && (
                <span className="auth-field-error">{fieldErrors.email}</span>
              )}
            </div>

            {/* Password */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-password">Password</label>
              <input
                id="signup-password"
                className="input"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              {fieldErrors.password && (
                <span className="auth-field-error">{fieldErrors.password}</span>
              )}
            </div>

            {/* Confirm Password */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-confirm">Confirm Password</label>
              <input
                id="signup-confirm"
                className="input"
                type="password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              {fieldErrors.confirmPassword && (
                <span className="auth-field-error">{fieldErrors.confirmPassword}</span>
              )}
            </div>

            {/* Submit */}
            <button
              id="signup-submit-btn"
              type="submit"
              className="btn btn-primary auth-submit"
              disabled={loading}
            >
              {loading ? (
                <><span className="auth-spinner" /> Creating account...</>
              ) : (
                "Create Account"
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="auth-footer">
          Already have an account?{" "}
          <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
