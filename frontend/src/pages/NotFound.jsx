/**
 * Forkproof — 404 / Not Found Page
 * PRD §3.11: Shows "Go to Dashboard" if logged in, "Go to Home" if not
 */

import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./NotFound.css";

export default function NotFound() {
  const { user } = useAuth();

  return (
    <div className="notfound-page">
      <div className="notfound-content animate-fade-in">
        <span className="notfound-code mono">404</span>
        <h1>Page not found</h1>
        <p>This page doesn't exist or you don't have permission to view it.</p>
        <Link
          to={user ? "/dashboard" : "/"}
          className="btn btn-primary"
          id="notfound-home-btn"
        >
          {user ? "Go to Dashboard" : "Go to Home"}
        </Link>
      </div>
    </div>
  );
}
