import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { useProject } from "../context/ProjectContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import Navbar from "../components/Navbar";
import "./CanonVault.css";

export default function CanonVault() {
  const { user } = useAuth();
  const { activeProjectId } = useProject();
  
  const [canons, setCanons] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [textRules, setTextRules] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [canonToDelete, setCanonToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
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
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const newFiles = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreateCanon = async () => {
    if (!textRules.trim() || selectedFiles.length === 0 || isCreating) return;
    
    setIsCreating(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const formData = new FormData();
      formData.append("text_rules", textRules);
      if (activeProjectId) {
        formData.append("project_id", activeProjectId);
      }
      selectedFiles.forEach(file => {
        formData.append("images", file);
      });

      const res = await fetch("http://localhost:8000/api/canons", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${session.access_token}`
        },
        body: formData
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to create Canon");
      }

      setTextRules("");
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      
      await fetchCanons();
    } catch (err) {
      console.error("Failed to create Canon:", err);
      alert(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteCanon = async () => {
    if (!canonToDelete) return;
    setIsDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      await apiFetch(`/api/canons/${canonToDelete.id}`, { method: "DELETE" }, session.access_token);
      setCanons(prev => prev.filter(c => c.id !== canonToDelete.id));
      setShowDeleteModal(false);
      setCanonToDelete(null);
    } catch (err) {
      console.error("Failed to delete canon:", err);
      alert("Failed to delete canon");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="canon-vault-layout">
      <Navbar />
      
      <main className="canon-vault-main">
        <div className="canon-split-left">
          <h3>Create New Canon</h3>
          <div className="card">
            <textarea
              className="input"
              placeholder="Enter comprehensive text rules (e.g., 'Character has red hair, glowing blue eyes, always wears a black trench coat...')"
              value={textRules}
              onChange={(e) => setTextRules(e.target.value)}
              style={{ minHeight: '150px', marginBottom: '16px', resize: 'vertical' }}
            />
            
            <div 
              className={`upload-dropzone ${isDragActive ? 'drag-active' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <p>{isDragActive ? "Drop images here" : "Click or Drag & Drop Reference Images (Required)"}</p>
              <input 
                type="file" 
                multiple 
                accept="image/*" 
                style={{ display: 'none' }} 
                ref={fileInputRef}
                onChange={handleFileChange}
              />
            </div>
            
            {selectedFiles.length > 0 && (
              <div className="preview-grid">
                {selectedFiles.map((file, idx) => (
                  <div key={idx} className="preview-item">
                    <img src={URL.createObjectURL(file)} alt="preview" />
                    <button className="remove-preview-btn" onClick={(e) => { e.stopPropagation(); removeFile(idx); }}>✕</button>
                  </div>
                ))}
              </div>
            )}
            
            <button 
              className="btn btn-primary" 
              style={{ marginTop: '16px', width: '100%' }}
              onClick={handleCreateCanon}
              disabled={!textRules.trim() || selectedFiles.length === 0 || isCreating}
            >
              {isCreating ? "Creating Canon..." : "Lock Canon"}
            </button>
          </div>
        </div>

        <div className="canon-split-right">
          <h3>Your Canon Vault</h3>
          <div className="canon-list">
            {isLoading ? (
              <p>Loading canons...</p>
            ) : canons.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                No Canons locked yet. Create one to enforce consistency across generations!
              </div>
            ) : (
              canons.map(c => (
                <div key={c.id} className="canon-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4>Canon #{c.id.substring(0, 8)}</h4>
                    <p>{c.text_rules}</p>
                    <p className="mono" style={{ marginTop: '8px' }}>Locked At: {new Date(c.created_at).toLocaleString()}</p>
                  </div>
                  <button 
                    className="btn btn-outline" 
                    onClick={() => { setCanonToDelete(c); setShowDeleteModal(true); }}
                    style={{ borderColor: 'var(--danger-color)', color: 'var(--danger-color)' }}
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* Custom Delete Modal */}
      {showDeleteModal && canonToDelete && (
        <div className="custom-modal-overlay">
          <div className="custom-modal-content">
            <h3>Delete Canon #{canonToDelete.id.substring(0, 8)}?</h3>
            <p style={{ marginTop: '16px', color: 'var(--text-secondary)' }}>
              Are you sure you want to delete this Canon? Existing reference files in B2 will remain locked but this Canon will no longer be available for generations.
            </p>
            <div className="custom-modal-actions" style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button 
                className="btn btn-outline" 
                onClick={() => { setShowDeleteModal(false); setCanonToDelete(null); }}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                style={{ background: 'var(--danger-color)' }}
                onClick={handleDeleteCanon}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete Canon"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
