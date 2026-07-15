import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import "./Verify.css";

export default function Verify() {
  const { id } = useParams();
  const [commit, setCommit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    fetchPublicCommit();
  }, [id]);

  const fetchPublicCommit = async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch(`/api/public/verify/${id}`);
      setCommit(res.commit);
    } catch (err) {
      console.error("Verification failed:", err);
      if (err.message.includes("404")) {
        setError("This generation either doesn't exist or hasn't been permanently verified/approved yet.");
      } else {
        setError("An error occurred while fetching the verified generation.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyHash = () => {
    if (commit && commit.manifest_hash) {
      navigator.clipboard.writeText(commit.manifest_hash);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="verify-layout">
        <div className="verify-header">
          <h1 className="logo">Forkproof</h1>
        </div>
        <main className="verify-main loading-state">
          <div className="spinner"></div>
          <p>Verifying immutability on B2...</p>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="verify-layout">
        <div className="verify-header">
          <Link to="/" style={{ textDecoration: 'none' }}><h1 className="logo">Forkproof</h1></Link>
        </div>
        <main className="verify-main error-state-page">
          <h2>❌ Verification Failed</h2>
          <p>{error}</p>
          <Link to="/" className="btn btn-outline" style={{ marginTop: 'var(--space-md)' }}>
            Return Home
          </Link>
        </main>
      </div>
    );
  }

  if (!commit) return null;

  return (
    <div className="verify-layout">
      {/* Minimal Header */}
      <header className="verify-header">
        <Link to="/" style={{ textDecoration: 'none' }}>
          <h1 className="logo">Forkproof</h1>
        </Link>
      </header>
      
      <main className="verify-main">
        <div className="verify-badge-container">
          <div className="verified-badge">
            <span className="verified-icon">✓</span>
            <span>Verified Authentic AI Generation</span>
          </div>
          <p className="verified-subtitle">
            This asset is immutably locked on Backblaze B2 and cryptographically verified.
          </p>
        </div>

        <div className="verify-content-split">
          {/* Left: Preview */}
          <div className="verify-preview-section">
            <div 
              className="preview-container" 
              onClick={() => setIsLightboxOpen(true)}
              title="Click to expand"
            >
              {commit.presigned_url ? (
                <img src={commit.presigned_url} alt={commit.prompt} className="commit-image" />
              ) : (
                <div className="no-asset">No media asset found</div>
              )}
            </div>
          </div>

          {/* Right: Info Panel */}
          <div className="verify-info-section card">
            <div className="info-block">
              <h4>Prompt</h4>
              <p className="prompt-text">{commit.prompt}</p>
              {commit.final_prompt && commit.final_prompt !== commit.prompt && (
                <div className="prompt-note" style={{ marginTop: '12px', padding: '12px', background: 'var(--bg-card-hover)', borderRadius: '8px', borderLeft: '3px solid var(--accent-primary)' }}>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}><strong>AI-enhanced for Canon compliance:</strong></p>
                  <p className="prompt-text" style={{ fontSize: '0.9rem' }}>{commit.final_prompt}</p>
                </div>
              )}
              {commit.note && (
                <p className="commit-note" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                  <strong>Note:</strong> {commit.note}
                </p>
              )}
            </div>

            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Provider</span>
                <span className="info-value mono">{commit.provider}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Model</span>
                <span className="info-value mono">{commit.model}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Generated On</span>
                <span className="info-value">{new Date(commit.created_at).toLocaleString()}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Approved On</span>
                <span className="info-value">{new Date(commit.approved_at).toLocaleString()}</span>
              </div>
            </div>

            {commit.manifest_hash && (
              <div className="info-block hash-block">
                <h4>Manifest Hash</h4>
                <div className="hash-container">
                  <span className="mono hash-text">{commit.manifest_hash}</span>
                  <button className="btn btn-outline copy-hash-btn" onClick={handleCopyHash}>
                    {copySuccess ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="verify-footer">
        <p>
          <span style={{opacity: 0.7}}>Verified with </span>
          <Link to="/" className="footer-link">Forkproof</Link>
        </p>
      </footer>

      {/* Lightbox Modal */}
      {isLightboxOpen && commit.presigned_url && (
        <div className="lightbox-overlay animate-fade-in" onClick={() => setIsLightboxOpen(false)}>
          <button className="lightbox-close" onClick={() => setIsLightboxOpen(false)}>✕</button>
          <img 
            src={commit.presigned_url} 
            alt="Fullscreen" 
            className="lightbox-image" 
            onClick={(e) => e.stopPropagation()} 
          />
        </div>
      )}
    </div>
  );
}
