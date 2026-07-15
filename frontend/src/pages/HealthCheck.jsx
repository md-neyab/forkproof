import { useState } from "react";
import { apiFetch } from "../lib/api.js";
import "./HealthCheck.css";

/**
 * Phase 0 — Health Check Page
 * Pings the backend /api/health endpoint to verify full-stack connectivity.
 * This page will be replaced by the Landing Page in Phase 1.
 */
export default function HealthCheck() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function pingBackend() {
    setLoading(true);
    setError(null);
    setStatus(null);

    try {
      const data = await apiFetch("/api/health");
      setStatus(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="health-page">
      <div className="health-container">
        {/* Logo / Title */}
        <div className="health-header">
          <div className="health-logo">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="#10B981" fillOpacity="0.15" />
              <path
                d="M16 6L10 12H14V20H18V12H22L16 6Z"
                fill="#10B981"
              />
              <path
                d="M10 22H22V26H10V22Z"
                fill="#10B981"
                fillOpacity="0.5"
              />
            </svg>
            <h1>Forkproof</h1>
          </div>
          <p className="health-subtitle">AI Provenance Engine</p>
        </div>

        {/* Status Card */}
        <div className="card health-card">
          <div className="health-card-header">
            <span className="mono">SYSTEM DIAGNOSTICS</span>
            <span className={`health-dot ${status ? "health-dot-ok" : ""}`} />
          </div>

          <div className="health-card-body">
            <p className="health-description">
              Phase 0 — Skeleton connectivity test. Click the button below to
              verify that the frontend can reach the backend API.
            </p>

            <button
              id="health-check-btn"
              className="btn btn-primary health-btn"
              onClick={pingBackend}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner" />
                  Pinging...
                </>
              ) : (
                "Ping Backend"
              )}
            </button>

            {/* Result */}
            {status && (
              <div className="health-result animate-fade-in">
                <div className="health-result-header">
                  <span className="health-check-icon">✓</span>
                  Connection Successful
                </div>
                <pre className="mono health-json">
{JSON.stringify(status, null, 2)}
                </pre>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="health-error animate-fade-in">
                <div className="health-error-header">
                  <span className="health-error-icon">✕</span>
                  Connection Failed
                </div>
                <p className="mono">{error}</p>
                <p className="health-error-hint">
                  Make sure the backend is running: <code>uvicorn app.main:app --reload</code>
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Tech Stack Footer */}
        <div className="health-footer">
          <span className="mono">FastAPI</span>
          <span className="health-footer-dot" />
          <span className="mono">React + Vite</span>
          <span className="health-footer-dot" />
          <span className="mono">Supabase</span>
          <span className="health-footer-dot" />
          <span className="mono">Backblaze B2</span>
        </div>
      </div>
    </div>
  );
}
