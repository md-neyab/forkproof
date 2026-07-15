import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Landing.css";

export default function Landing() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="landing-container">
      <nav className="landing-nav">
        <div className="landing-logo">Forkproof</div>
        <div className="landing-auth-links">
          <Link to="/login" className="btn btn-outline">Log in</Link>
          <Link to="/signup" className="btn btn-primary">Sign up</Link>
        </div>
      </nav>

      <main className="landing-main">
        <section className="hero-section">
          <div className="hero-badge">Verifiable AI Providence</div>
          <h1 className="hero-title">
            The Source of Truth for <br />
            <span className="hero-highlight">AI-Generated Assets</span>
          </h1>
          <p className="hero-subtitle">
            Immutable tracking, cryptographic verification, and bulletproof lineage graphs. 
            Powered by Backblaze B2 Object Lock.
          </p>
          <div className="hero-cta">
            <Link to="/signup" className="btn btn-primary btn-lg">Start Tracking</Link>
            <Link to="/login" className="btn btn-outline btn-lg">View Demo</Link>
          </div>
        </section>

        <section className="features-section">
          <div className="feature-card">
            <div className="feature-icon">🔒</div>
            <h3>Tamper-Proof Storage</h3>
            <p>Every asset is locked with Backblaze B2 Object Lock immutability rules. No one, not even admins, can alter history.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🌳</div>
            <h3>Lineage Graphs</h3>
            <p>Visually trace every image back to its original prompt, seed, and base models through comprehensive DAG visualizations.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">✅</div>
            <h3>Cryptographic Verification</h3>
            <p>Validate the authenticity and provenance of any asset using Manifest Hashes independently verifiable by any third party.</p>
          </div>
        </section>
      </main>
      
      <footer className="landing-footer">
        <p>&copy; {new Date().getFullYear()} Forkproof. All rights reserved.</p>
      </footer>
    </div>
  );
}
