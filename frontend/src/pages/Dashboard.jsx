import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useProject } from "../context/ProjectContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import Navbar from "../components/Navbar";
import { useCommitsCache } from "../context/CommitsCacheContext";
import "./Dashboard.css";

export default function Dashboard() {
  const { user } = useAuth();
  const { activeProjectId } = useProject();
  const { fetchCommits, prependCommit } = useCommitsCache();
  
  const [modality, setModality] = useState("image");
  const [prompt, setPrompt] = useState("");
  const [note, setNote] = useState("");
  const [preferredProvider, setPreferredProvider] = useState("auto");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationResult, setGenerationResult] = useState(null); // { status: 'loading' | 'success' | 'error', data: commit, error: str }
  const [loadingStatus, setLoadingStatus] = useState("Generating... this can take 15-30 seconds");
  
  const [recentCommits, setRecentCommits] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [canons, setCanons] = useState([]);
  const [selectedCanonId, setSelectedCanonId] = useState("");
  
  const location = useLocation();
  const [forkParent, setForkParent] = useState(null);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    fetchRecentHistory();
    fetchCanons();
  }, [activeProjectId]);

  const fetchCanons = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      if (!activeProjectId) return;
      
      const res = await apiFetch(`/api/canons?project_id=${activeProjectId}`, {}, session.access_token);
      setCanons(res);
    } catch (err) {
      console.error("Failed to fetch canons:", err);
    }
  };

  useEffect(() => {
    if (location.state?.forkFrom) {
      const parent = location.state.forkFrom;
      setPrompt(parent.prompt);
      setModality(parent.modality);
      setForkParent(parent);
      
      // Clear the router state so refreshing doesn't re-trigger
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const fetchRecentHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      if (!activeProjectId) return;
      
      const allCommits = await fetchCommits(false, activeProjectId);
      setRecentCommits(allCommits.slice(0, 6));
    } catch (err) {
      console.error("Failed to fetch recent history:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    setGenerationResult({ status: 'loading', data: null, error: null });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      // Pass timeout manually via AbortController so fetch doesn't timeout early on the browser side.
      // 300 seconds timeout for generation (backend QA fallback chain can take up to 250s).
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000);
      
      const tracking_id = crypto.randomUUID();
      setLoadingStatus("Generating... this can take 15-30 seconds");

      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

      pollIntervalRef.current = setInterval(async () => {
        try {
          const { data: { session: pollSession } } = await supabase.auth.getSession();
          if (!pollSession) return;
          const statusRes = await apiFetch(`/api/generate/status/${tracking_id}`, {}, pollSession.access_token);
          if (statusRes.status_text) {
            setLoadingStatus(statusRes.status_text);
          }
        } catch (e) {
          // Ignore polling errors
        }
      }, 2000);

      const res = await apiFetch("/api/generate", {
        method: "POST",
        body: JSON.stringify({ 
          prompt, 
          modality, 
          note: note.trim() || null,
          parent_commit_id: forkParent ? forkParent.id : null,
          canon_id: selectedCanonId || null,
          project_id: activeProjectId,
          preferred_provider: preferredProvider,
          tracking_id: tracking_id
        }),
        signal: controller.signal
      }, session.access_token);
      
      clearTimeout(timeoutId);

      if (res.status === "success") {
        setGenerationResult({ status: 'success', data: res.commit, error: null });
        // Update cache and local state
        prependCommit(res.commit);
        setRecentCommits(prev => [res.commit, ...prev].slice(0, 6));
      }
    } catch (err) {
      console.error("Generation error:", err);
      // AbortError mapping
      const errMsg = err.name === 'AbortError' ? 'Generation timed out (5m limit). Please try again.' : err.message;
      setGenerationResult({ status: 'error', data: null, error: errMsg });
    } finally {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setIsGenerating(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Navbar />
      
      <main className="dashboard-main">
        {/* Generate Section */}
        <section className="generate-section card">
          <div className="modality-toggle">
            <button 
              className={`toggle-btn ${modality === 'image' ? 'active' : ''}`}
              onClick={() => setModality('image')}
            >
              Image
            </button>
            <button 
              className="toggle-btn disabled"
              title="Coming Soon"
              onClick={() => {}}
            >
              Video <span className="coming-soon">Coming Soon</span>
            </button>
          </div>
          
          <div className="canon-selector" style={{ marginBottom: 'var(--space-md)', display: 'flex', gap: '8px' }}>
            <select 
              className="input" 
              value={selectedCanonId} 
              onChange={(e) => setSelectedCanonId(e.target.value)}
              disabled={isGenerating}
              style={{ flex: 1 }}
            >
              <option value="">-- No Canon (Free Generation) --</option>
              {canons.map(c => (
                <option key={c.id} value={c.id}>
                  Canon: {c.text_rules.substring(0, 50)}...
                </option>
              ))}
            </select>
            
            <select
              className="input"
              value={preferredProvider}
              onChange={(e) => setPreferredProvider(e.target.value)}
              disabled={isGenerating}
              style={{ flex: 1 }}
            >
              <option value="auto">Model: Auto (Recommended)</option>
              <option value="nvidia-image">Model: NVIDIA (Balanced)</option>
              <option value="hf-free">Model: Hugging Face (Fast)</option>
            </select>
          </div>
          
          <div className="prompt-box-container">
            {forkParent && (
              <div className="fork-banner">
                <span className="mono">↳ Forking from: {forkParent.prompt.length > 40 ? forkParent.prompt.substring(0, 40) + '...' : forkParent.prompt}</span>
                <button className="dismiss-btn" onClick={() => setForkParent(null)} title="Cancel fork">✕</button>
              </div>
            )}
            <textarea
              className="prompt-textarea"
              placeholder="Describe your scene in detail..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={500}
              disabled={isGenerating}
            />
            <div className="char-counter">
              {prompt.length}/500
            </div>
          </div>
          
          <input
            className="input note-input"
            type="text"
            placeholder="Add a note (optional) — e.g. 'trying warmer lighting'"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isGenerating}
            style={{ marginBottom: 'var(--space-md)' }}
          />
          
          <button 
            className="btn generate-btn btn-primary" 
            onClick={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
          >
            {isGenerating ? (
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                <div className="spinner" style={{ width: '18px', height: '18px', borderTopColor: '#000' }}></div>
                Generating...
              </span>
            ) : "Generate"}
          </button>

          {/* Result Preview Area */}
          <div className="result-preview-area">
            {!generationResult && (
              <div className="empty-state">
                Your generation will appear here
              </div>
            )}
            
            {generationResult?.status === 'loading' && (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>{loadingStatus}</p>
              </div>
            )}
            
            {generationResult?.status === 'error' && (
              <div className="error-state">
                Generation failed — {generationResult.error}
              </div>
            )}
            
            {generationResult?.status === 'success' && generationResult.data && (
              <div className="success-state animate-fade-in">
                <img 
                  src={generationResult.data.presigned_url} 
                  alt="Generated asset" 
                  className="preview-image"
                />
                <div className="success-actions">
                  <button className="btn btn-primary" onClick={() => {
                    setPrompt("");
                    setNote("");
                    setGenerationResult(null);
                    setForkParent(null);
                  }}>
                    Generate Another
                  </button>
                  <Link to={`/commit/${generationResult.data.id}`} className="btn btn-secondary">
                    View Full Details
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Recent Generations Grid */}
        <section className="recent-history-section">
          <div className="section-header">
            <h3>Recent Generations</h3>
            <Link to="/history" className="see-all-link">See all history →</Link>
          </div>
          
          {isLoadingHistory ? (
            <div className="loading-history">
              <div className="spinner" style={{ width: '24px', height: '24px', margin: '0 auto var(--space-md)' }}></div>
              <p>Fetching history...</p>
            </div>
          ) : recentCommits.length === 0 ? (
            <div className="empty-history card">
              No generations yet — try the box above!
            </div>
          ) : (
            <div className="history-grid">
              {recentCommits.map(commit => (
                <Link to={`/commit/${commit.id}`} key={commit.id} className="history-card card">
                  <div className="card-thumbnail">
                    {commit.presigned_url ? (
                      <img src={commit.presigned_url} alt={commit.prompt} />
                    ) : (
                      <div className="no-thumbnail">No image</div>
                    )}
                  </div>
                  <div className="card-info">
                    <p className="card-prompt">{commit.prompt.length > 40 ? commit.prompt.substring(0, 40) + '...' : commit.prompt}</p>
                    <div className="card-meta">
                      <span className="card-time">{new Date(commit.created_at).toLocaleDateString()}</span>
                      <span className={`status-badge status-${commit.status}`}>
                        {commit.status === 'approved' && <span style={{marginRight: '4px'}}>🔒</span>}
                        {commit.status}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
