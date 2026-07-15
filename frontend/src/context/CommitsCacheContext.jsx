import { createContext, useContext, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";

const CommitsCacheContext = createContext(null);

export function CommitsCacheProvider({ children }) {
  // Store the full commits list and a timestamp
  const [cachedCommits, setCachedCommits] = useState([]);
  const [cachedProjectId, setCachedProjectId] = useState(null);
  const [lastFetched, setLastFetched] = useState(null);
  
  // Define stale threshold (50 minutes)
  const STALE_DURATION_MS = 50 * 60 * 1000;

  const fetchCommits = useCallback(async (forceRefresh = false, projectId = null) => {
    const now = Date.now();
    const isStale = lastFetched && (now - lastFetched > STALE_DURATION_MS);
    const projectChanged = cachedProjectId !== projectId;
    
    // Clear cache immediately on project change so no old data lingers
    if (projectChanged) {
      setCachedCommits([]);
      setCachedProjectId(projectId);
    }

    // If not forcing refresh, project hasn't changed, and we have cache, return it immediately
    if (!forceRefresh && !projectChanged && cachedCommits.length > 0) {
      if (isStale) {
        // Trigger background refresh silently
        fetchCommitsFromAPI(projectId).then(commits => {
          if (commits) {
            setCachedCommits(commits);
            setLastFetched(Date.now());
          }
        });
      }
      return cachedCommits;
    }

    // Otherwise, block and fetch fresh data
    const newCommits = await fetchCommitsFromAPI(projectId);
    if (newCommits) {
      setCachedCommits(newCommits);
      setCachedProjectId(projectId);
      setLastFetched(Date.now());
      return newCommits;
    }
    return [];
  }, [cachedCommits, lastFetched, cachedProjectId]);

  const fetchCommitsFromAPI = async (projectId) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return null;

      let url = "/api/commits";
      if (projectId) {
        url += `?project_id=${projectId}`;
      }

      const res = await apiFetch(url, {}, session.access_token);
      return res.commits;
    } catch (err) {
      console.error("Failed to fetch commits for cache:", err);
      return null;
    }
  };

  // Useful when a new commit is generated so we can immediately inject it into cache
  const prependCommit = useCallback((newCommit) => {
    setCachedCommits(prev => [newCommit, ...prev]);
  }, []);

  // When filters are used (like in History page), we can either filter the cache 
  // or bypass cache and hit the API. For this V1, let's provide the raw cached list 
  // and the consumer can filter locally if needed.

  return (
    <CommitsCacheContext.Provider value={{ 
      cachedCommits, 
      fetchCommits, 
      prependCommit 
    }}>
      {children}
    </CommitsCacheContext.Provider>
  );
}

export const useCommitsCache = () => {
  const context = useContext(CommitsCacheContext);
  if (!context) {
    throw new Error("useCommitsCache must be used within a CommitsCacheProvider");
  }
  return context;
};
