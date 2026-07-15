import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useProject } from "../context/ProjectContext";
import "./Navbar.css";

export default function Navbar() {
  const { user, signOut } = useAuth();
  const { projects, activeProjectId, switchProject, createProject } = useProject();
  const navigate = useNavigate();
  const location = useLocation();

  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    try {
      await createProject(newProjectName);
      setIsCreating(false);
      setNewProjectName("");
    } catch (err) {
      alert("Failed to create project");
    }
  };

  const displayName = user?.user_metadata?.display_name || user?.email?.split("@")[0] || "User";

  return (
    <nav className="navbar">
      <div className="navbar-container">
        
        <div className="navbar-left">
          <Link to="/" className="navbar-logo">
            Forkproof
          </Link>
        </div>

        <div className="navbar-center">
          <div className="navbar-links">
            <Link 
              to="/dashboard" 
              className={`nav-link ${location.pathname === "/dashboard" ? "active" : ""}`}
            >
              Dashboard
            </Link>
            <Link 
              to="/history" 
              className={`nav-link ${location.pathname === "/history" ? "active" : ""}`}
            >
              History
            </Link>
            <Link 
              to="/graph" 
              className={`nav-link ${location.pathname === "/graph" ? "active" : ""}`}
            >
              Lineage Graph
            </Link>
            <Link 
              to="/canons" 
              className={`nav-link ${location.pathname === "/canons" ? "active" : ""}`}
            >
              Canon Vault
            </Link>
          </div>
        </div>

        <div className="navbar-right">
          <div className="navbar-projects">
            {isCreating ? (
              <form onSubmit={handleCreateProject} style={{ display: 'flex', gap: '4px' }}>
                <input 
                  type="text" 
                  value={newProjectName} 
                  onChange={e => setNewProjectName(e.target.value)}
                  placeholder="Project Name..."
                  style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', background: '#111', color: '#fff' }}
                  autoFocus
                />
                <button type="submit" className="btn btn-sm btn-primary" style={{ padding: '4px 8px' }}>Add</button>
                <button type="button" onClick={() => setIsCreating(false)} className="btn btn-sm btn-outline" style={{ padding: '4px 8px' }}>✕</button>
              </form>
            ) : (
              <div className="custom-dropdown" ref={dropdownRef}>
                <button 
                  className="dropdown-toggle"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                >
                  <span className="dropdown-text">
                    {activeProjectId ? projects.find(p => p.id === activeProjectId)?.name || "Select Project" : "Select Project"}
                  </span>
                  <span className="dropdown-arrow">▼</span>
                </button>
                
                {isDropdownOpen && (
                  <div className="dropdown-menu">
                    {projects.map(p => (
                      <button 
                        key={p.id} 
                        className={`dropdown-item ${activeProjectId === p.id ? 'active' : ''}`}
                        onClick={() => {
                          switchProject(p.id);
                          setIsDropdownOpen(false);
                        }}
                      >
                        {p.name}
                      </button>
                    ))}
                    <div className="dropdown-divider"></div>
                    <button 
                      className="dropdown-item new-project-item"
                      onClick={() => {
                        setIsCreating(true);
                        setIsDropdownOpen(false);
                      }}
                    >
                      + New Project
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="navbar-user">
            <span className="navbar-username">Hi, {displayName}</span>
            <button className="nav-logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>

      </div>
    </nav>
  );
}
