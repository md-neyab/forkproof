"""
Forkproof — FastAPI Application Entry Point
Phase 0: Health check ✓
Phase 1: Auth middleware + /api/auth/me endpoint ✓
Phase 2: B2 connection test endpoint
"""

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.auth import get_current_user
from app.routers import b2_router, generate_router, commits_router, public_router, canons_router, projects_router

app = FastAPI(
    title="Forkproof API",
    version="0.1.0",
    description="AI provenance & lineage tracking — backend API",
)

# --- CORS (allow frontend dev server) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Core API routers
app.include_router(projects_router.router)
app.include_router(canons_router.router)
app.include_router(generate_router.router)
app.include_router(commits_router.router)
app.include_router(public_router.router)


# ------------------------------------------------------------------
# Phase 0 — Health Check (public)
# ------------------------------------------------------------------
@app.get("/api/health")
async def health_check():
    """Simple health-check endpoint — frontend pings this to confirm backend is alive."""
    return {
        "status": "ok",
        "app": "Forkproof",
        "version": "0.1.0",
        "phase": 1,
    }


# ------------------------------------------------------------------
# Phase 1 — Auth: Get Current User (protected)
# ------------------------------------------------------------------
@app.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """
    Returns the currently authenticated user's info.
    Requires a valid Supabase JWT in the Authorization: Bearer <token> header.
    """
    return {
        "id": current_user["id"],
        "email": current_user["email"],
    }
