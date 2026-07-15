import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCommitsCache } from "../context/CommitsCacheContext";
import Navbar from "../components/Navbar";
import "./CommitDetail.css";

export default function CommitDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cachedCommits } = useCommitsCache();
  
  const [commit, setCommit] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [forks, setForks] = useState([]);
  const [filterModality, setFilterModality] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const filteredForks = forks.filter(f => {
    if (filterModality !== "all" && f.modality !== filterModality) return false;
    if (filterStatus !== "all" && f.status !== filterStatus) return false;
    return true;
  });

  useEffect(() => {
    fetchCommitDetails();
    fetchForks();
  }, [id]);

  const fetchForks = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const res = await apiFetch(`/api/commits/${id}/forks`, {}, session.access_token);
      setForks(res.forks || []);
    } catch (err) {
      console.error("Failed to fetch forks:", err);
    }
  };

  const fetchCommitDetails = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // 1. Check local memory cache first for instant load
      const cached = cachedCommits.find(c => c.id === id);
      if (cached) {
        setCommit(cached);
        setIsLoading(false);
        return;
      }
      
      // 2. Not in cache (e.g. direct link), fetch from backend
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      const res = await apiFetch(`/api/commits/${id}`, {}, session.access_token);
      setCommit(res.commit);
    } catch (err) {
      console.error("Failed to fetch commit:", err);
      // Handle explicit 403 Access Denied
      if (err.message.includes("403") || err.message.includes("Access denied")) {
        setError("Access Denied. This commit is private and you are not the owner.");
      } else if (err.message.includes("404")) {
        setError("Commit not found.");
      } else {
        setError("An error occurred while fetching the commit.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await apiFetch(`/api/commits/${id}/download`, {}, session.access_token);
      
      // We got a presigned URL with Content-Disposition attachment.
      // We can just set window.location or use an invisible iframe/link.
      const link = document.createElement('a');
      link.href = res.url;
      // We don't need a download attribute because the backend forces attachment
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Download failed:", err);
      alert("Download failed. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFork = () => {
    // Navigate to Dashboard with state
    navigate("/dashboard", { state: { forkFrom: commit } });
  };

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await apiFetch(`/api/commits/${id}/approve`, { method: "POST" }, session.access_token);
      
      setCommit(res.commit);
      setShowApproveModal(false);
    } catch (err) {
      console.error("Approval failed:", err);
      alert(err.message || "Approval failed");
    } finally {
      setIsApproving(false);
    }
  };

  // --- Render logic ---

  if (isLoading) {
    return (
      <div className="commit-detail-layout">
        <Navbar />
        <main className="commit-detail-main loading-state">
          <div className="spinner"></div>
          <p>Loading commit details...</p>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="commit-detail-layout">
        <Navbar />
        <main className="commit-detail-main error-state-page">
          <h2>{error.includes("Access Denied") ? "🔒 Access Denied" : "❌ Error"}</h2>
          <p>{error}</p>
          <Link to="/dashboard" className="btn btn-outline" style={{ marginTop: 'var(--space-md)' }}>
            Go to Dashboard
          </Link>
        </main>
      </div>
    );
  }

  if (!commit) return null;

  const isOwner = user?.id === commit.user_id;

  return (
    <div className="commit-detail-layout">
      <Navbar />
      
      <main className="commit-detail-main">
        <div className="commit-header">
          <Link to="/history" className="back-link">← Back to History</Link>
          <div className="commit-actions">
            {commit.status === 'approved' && (
              <button className="btn btn-outline" onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/verify/${commit.id}`);
                alert("Share link copied!");
              }}>
                Copy Share Link
              </button>
            )}
            <button 
              className="btn btn-outline" 
              onClick={handleDownload}
              disabled={isDownloading}
            >
              {isDownloading ? "Downloading..." : "Download Original"}
            </button>
          </div>
        </div>

        <div className="commit-content-split">
          {/* Left: Preview */}
          <div className="commit-preview-section">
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
          <div className="commit-info-section card">
            <div className="info-badge-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span className={`status-badge status-${commit.status}`}>{commit.status}</span>
              {commit.status === 'approved' && (
                <span className="approved-lock-icon" title={`Locked until ${new Date(commit.object_lock_until).toLocaleDateString()}`}>🔒</span>
              )}
              <span className="mono">{new Date(commit.created_at).toLocaleString()}</span>
            </div>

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

            {commit.parent_commit_id && (
              <div className="info-block lineage-block">
                <h4>Lineage</h4>
                <Link to={`/commit/${commit.parent_commit_id}`} className="lineage-link">
                  Forked from parent commit →
                </Link>
              </div>
            )}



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
                <span className="info-label">Modality</span>
                <span className="info-value mono">{commit.modality}</span>
              </div>
              {commit.canon_id && (
                <>
                  <div className="info-item" style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                    <span className="info-label">Canon ID</span>
                    <span className="info-value mono" style={{ wordBreak: 'break-all' }}>{commit.canon_id}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">QA Score</span>
                    <span className="info-value mono">{commit.qa_score ?? 'N/A'}/100</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">QA Retries</span>
                    <span className="info-value mono">{commit.retry_count ?? 0}/3</span>
                  </div>
                  <div className="info-item" style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                    <span className="info-label">QA Reason</span>
                    <span className="info-value" style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>{commit.qa_reason || 'N/A'}</span>
                  </div>
                </>
              )}
            </div>

            {isOwner && (
              <div className="owner-actions">
                <button className="btn btn-primary fork-btn" onClick={handleFork}>
                  Fork this Generation
                </button>
                {commit.status !== 'approved' && (
                  <button 
                    className="btn btn-outline approve-btn"
                    style={{ borderColor: commit.status === 'rejected' ? 'var(--status-rejected)' : 'var(--accent)', color: commit.status === 'rejected' ? 'var(--status-rejected)' : 'var(--accent)' }}
                    onClick={() => setShowApproveModal(true)}
                  >
                    {commit.status === 'rejected' ? "Force Approve" : "Approve (Lock)"}
                  </button>
                )}
              </div>
            )}
            
            {!isOwner && commit.status === 'approved' && (
              <div className="public-notice">
                <p>This is a publicly approved commit.</p>
              </div>
            )}
          </div>
        </div>

        {/* Forks Section (Full Width) */}
        {forks.length > 0 && (
          <div className="commit-forks-section" style={{ marginTop: 'var(--space-2xl)' }}>
            <div className="history-header" style={{ marginBottom: 'var(--space-md)' }}>
              <h3>Forks of this generation</h3>
              <div className="history-filters">
                <select 
                  className="filter-select"
                  value={filterModality} 
                  onChange={e => setFilterModality(e.target.value)}
                >
                  <option value="all">All Media</option>
                  <option value="image">Images Only</option>
                  <option value="video">Videos Only</option>
                </select>
                
                <select 
                  className="filter-select"
                  value={filterStatus} 
                  onChange={e => setFilterStatus(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="draft">Drafts</option>
                  <option value="passed_qa">Passed QA</option>
                  <option value="rejected">Rejected</option>
                  <option value="approved">Approved</option>
                </select>
              </div>
            </div>

            <div className="history-list-container">
              {filteredForks.length === 0 ? (
                <div className="history-empty card">
                  No forks found matching this filter.
                </div>
              ) : (
                <div className="history-list">
                  {filteredForks.map(fork => (
                    <Link to={`/commit/${fork.id}`} key={fork.id} className="history-row card">
                      <div className="history-row-thumbnail">
                        {fork.presigned_url ? (
                          <img src={fork.presigned_url} alt="Thumbnail" />
                        ) : (
                          <div className="no-thumbnail">No media</div>
                        )}
                      </div>
                      
                      <div className="history-row-details">
                        <div className="history-row-header">
                          <div className="history-row-prompt-container">
                            <p className="history-row-prompt" style={{ margin: 0 }}>
                              {fork.prompt}
                            </p>
                            {fork.note && (
                              <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', fontWeight: 'normal' }}>
                                Note: {fork.note}
                              </span>
                            )}
                          </div>
                          <span className={`status-badge status-${fork.status}`}>
                            {fork.status}
                          </span>
                        </div>
                        
                        <div className="history-row-footer">
                          <span className="meta-item provider-model">
                            {fork.provider} • {fork.model}
                          </span>
                          <span className="meta-item time">
                            {new Date(fork.created_at).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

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

      {/* Approve Modal */}
      {showApproveModal && (
        <div className="lightbox-overlay animate-fade-in" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content card" style={{ maxWidth: '400px', width: '90%', padding: '24px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', zIndex: 1001 }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Approve Generation</h3>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.5' }}>
              Are you sure? This will permanently lock the asset in B2 with Object Lock and cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
              <button 
                className="btn btn-outline" 
                onClick={() => setShowApproveModal(false)}
                disabled={isApproving}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleApprove}
                disabled={isApproving}
              >
                {isApproving ? "Approving..." : "Confirm Approve"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
