import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  const fetchProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      setActiveProjectId(null);
      setIsLoadingProjects(false);
      return;
    }
    
    setIsLoadingProjects(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      
      const res = await apiFetch("/api/projects", {}, session.access_token);
      setProjects(res);
      
      // If we have projects but no active one selected, pick the first one (oldest = default)
      if (res.length > 0 && !activeProjectId) {
        setActiveProjectId(res[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch projects:", err);
    } finally {
      setIsLoadingProjects(false);
    }
  }, [user, activeProjectId]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const switchProject = (projectId) => {
    setActiveProjectId(projectId);
  };

  const createProject = async (name) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return null;
      
      const res = await apiFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name })
      }, session.access_token);
      
      setProjects([...projects, res]);
      setActiveProjectId(res.id);
      return res;
    } catch (err) {
      console.error("Failed to create project:", err);
      throw err;
    }
  };

  return (
    <ProjectContext.Provider value={{
      projects,
      activeProjectId,
      switchProject,
      createProject,
      isLoadingProjects,
      refreshProjects: fetchProjects
    }}>
      {children}
    </ProjectContext.Provider>
  );
}

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProject must be used within a ProjectProvider");
  return context;
};
