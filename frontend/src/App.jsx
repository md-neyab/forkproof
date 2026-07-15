import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ProjectProvider } from "./context/ProjectContext.jsx";
import { CommitsCacheProvider } from "./context/CommitsCacheContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { useState, useEffect } from "react";

// Pages
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import NotFound from "./pages/NotFound.jsx";
import History from "./pages/History.jsx";
import CommitDetail from "./pages/CommitDetail.jsx";
import Verify from "./pages/Verify.jsx";
import GraphView from "./pages/GraphView.jsx";
import CanonVault from "./pages/CanonVault.jsx";

// --- Styles ---
import "./index.css";

export default function App() {
  const [showAuthError, setShowAuthError] = useState(false);

  useEffect(() => {
    const handleAuthError = () => {
      setShowAuthError(true);
      setTimeout(() => setShowAuthError(false), 5000);
    };
    window.addEventListener('auth-error', handleAuthError);
    return () => window.removeEventListener('auth-error', handleAuthError);
  }, []);

  return (
    <AuthProvider>
      <ProjectProvider>
        <CommitsCacheProvider>
          <Routes>
            {/* Public Route */}
            <Route path="/" element={<Landing />} />

            {/* Auth routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Public Verification Route */}
            <Route path="/verify/:id" element={<Verify />} />

            {/* Protected routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ProtectedRoute>
                  <History />
                </ProtectedRoute>
              }
            />
            <Route
              path="/graph"
              element={
                <ProtectedRoute>
                  <GraphView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/canons"
              element={
                <ProtectedRoute>
                  <CanonVault />
                </ProtectedRoute>
              }
            />
            <Route
              path="/commit/:id"
              element={
                <ProtectedRoute>
                  <CommitDetail />
                </ProtectedRoute>
              }
            />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          
          {showAuthError && (
            <div className="global-toast error-toast">
              Connection issue — please check your internet and try again.
            </div>
          )}
        </CommitsCacheProvider>
      </ProjectProvider>
    </AuthProvider>
  );
}
