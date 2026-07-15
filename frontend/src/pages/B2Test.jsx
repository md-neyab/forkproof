/**
 * Forkproof — B2 Test Page (/b2-test)
 * Phase 2: Verifies Backblaze B2 connectivity from the frontend.
 * Dev-only page — will be removed after Phase 2 is verified.
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiFetch } from "../lib/api.js";
import "./B2Test.css";

export default function B2Test() {
  const { session } = useAuth();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleTest() {
    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const token = session?.access_token;
      const data = await apiFetch("/api/b2/test", {}, token);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="b2test-page">
      <div className="b2test-container">
        {/* Header */}
        <div className="b2test-header">
          <Link to="/dashboard" className="b2test-back">← Dashboard</Link>
          <div>
            <h1>B2 Connection Test</h1>
            <p className="mono">Phase 2 — Backblaze B2 Diagnostic</p>
          </div>
        </div>

        {/* Card */}
        <div className="card b2test-card animate-fade-in">
          <div className="b2test-card-header">
            <span className="mono">STORAGE DIAGNOSTIC</span>
            <span className={`b2test-dot ${result ? "b2test-dot-ok" : error ? "b2test-dot-err" : ""}`} />
          </div>

          <div className="b2test-card-body">
            <p className="b2test-description">
              This test uploads a tiny file to Backblaze B2 and deletes it immediately —
              confirming that credentials and bucket name are correct.
            </p>

            <button
              id="b2-test-btn"
              className="btn btn-primary b2test-btn"
              onClick={handleTest}
              disabled={loading || !session}
            >
              {loading ? (
                <><span className="b2test-spinner" /> Testing B2...</>
              ) : (
                "Run B2 Test"
              )}
            </button>

            {!session && (
              <p className="b2test-warn">
                You must be logged in to run this test.{" "}
                <Link to="/login">Login →</Link>
              </p>
            )}

            {/* Success */}
            {result && (
              <div className="b2test-success animate-fade-in">
                <div className="b2test-result-header">
                  <span className="b2test-icon-ok">✓</span>
                  B2 Connection Successful
                </div>
                <pre className="mono b2test-json">{JSON.stringify(result, null, 2)}</pre>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="b2test-error animate-fade-in">
                <div className="b2test-result-header">
                  <span className="b2test-icon-err">✕</span>
                  B2 Connection Failed
                </div>
                <p className="mono b2test-error-msg">{error}</p>
                <p className="b2test-hint">
                  Check <code>B2_KEY_ID</code>, <code>B2_APP_KEY</code>, and{" "}
                  <code>B2_BUCKET_NAME</code> in your <code>.env</code> file.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
