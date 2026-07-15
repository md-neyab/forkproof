import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useProject } from "../context/ProjectContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import Navbar from "../components/Navbar";
import { useCommitsCache } from "../context/CommitsCacheContext";
import "./History.css";

export default function History() {
  const { user } = useAuth();
  const { activeProjectId } = useProject();
  const { fetchCommits } = useCommitsCache();
  
  const [commits, setCommits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [filterModality, setFilterModality] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => {
    fetchHistory();
  }, [filterModality, filterStatus, activeProjectId]);

  const fetchHistory = async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      if (!activeProjectId) return;
      
      const allCommits = await fetchCommits(true, activeProjectId); // forceRefresh=true for History
      let filtered = allCommits;
      
      if (filterModality !== "all") {
        filtered = filtered.filter(c => c.modality === filterModality);
      }
      if (filterStatus !== "all") {
        filtered = filtered.filter(c => c.status === filterStatus);
      }
      
      setCommits(filtered);
    } catch (err) {
      console.error("Failed to fetch history:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="history-layout">
      <Navbar />
      
      <main className="history-main">
        <div className="history-header">
          <h2>All Generations</h2>
          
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
          {isLoading ? (
            <div className="history-loading">
              <div className="spinner"></div>
              Loading history...
            </div>
          ) : commits.length === 0 ? (
            <div className="history-empty card">
              No generations found matching this filter.
            </div>
          ) : (
            <div className="history-list">
              {commits.map(commit => (
                <Link to={`/commit/${commit.id}`} key={commit.id} className="history-row card">
                  <div className="history-row-thumbnail">
                    {commit.presigned_url ? (
                      <img src={commit.presigned_url} alt="Thumbnail" />
                    ) : (
                      <div className="no-thumbnail">No image</div>
                    )}
                  </div>
                  
                  <div className="history-row-details">
                    <div className="history-row-header">
                      <div className="history-row-prompt-container">
                        <p className="history-row-prompt" style={{ margin: 0 }}>
                          {commit.prompt}
                        </p>
                        {commit.note && (
                          <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', fontWeight: 'normal' }}>
                            Note: {commit.note}
                          </span>
                        )}
                      </div>
                      <span className={`status-badge status-${commit.status}`}>
                        {commit.status === 'approved' && <span style={{marginRight: '4px'}}>🔒</span>}
                        {commit.status}
                      </span>
                    </div>
                    
                    <div className="history-row-footer">
                      <span className="meta-item provider-model">
                        {commit.provider} • {commit.model}
                      </span>
                      <span className="meta-item time">
                        {new Date(commit.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
