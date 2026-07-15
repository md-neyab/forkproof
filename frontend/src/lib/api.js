/**
 * Forkproof — API Client
 * Centralized fetch wrapper for backend calls.
 * All backend endpoints go through here.
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

/**
 * Makes an authenticated API call to the Forkproof backend.
 * @param {string} endpoint - API path (e.g. "/api/health")
 * @param {object} options - fetch options (method, body, headers, etc.)
 * @param {string|null} token - Supabase JWT token for auth (optional for public endpoints)
 * @returns {Promise<object>} - parsed JSON response
 */
export async function apiFetch(endpoint, options = {}, token = null) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent('auth-error'));
    }
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.detail || `API error: ${response.status}`);
  }

  return response.json();
}
