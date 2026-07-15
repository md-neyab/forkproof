"""
Forkproof — Configuration
Loads environment variables from .env and exposes them as typed settings.
"""

import os
from dotenv import load_dotenv
from typing import Optional

# Load .env from project root (one level up from /backend)
load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))


class Settings:
    """Application settings loaded from environment variables."""

    # --- Supabase ---
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_JWT_SECRET: str = os.getenv("SUPABASE_JWT_SECRET", "")

    # --- Backblaze B2 ---
    B2_KEY_ID: str = os.getenv("B2_KEY_ID", "")
    B2_APP_KEY: str = os.getenv("B2_APP_KEY", "")
    B2_BUCKET_NAME: str = os.getenv("B2_BUCKET_NAME", "")

    # --- AI Providers (always called through Genblaze, never directly) ---
    NVIDIA_NIM_API_KEY: Optional[str] = os.getenv("NVIDIA_NIM_API_KEY")
    HUGGINGFACE_API_KEY: Optional[str] = os.getenv("HUGGINGFACE_API_KEY")
    GROQ_API_KEY: Optional[str] = os.getenv("GROQ_API_KEY")

    # --- App ---
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173")
    OBJECT_LOCK_RETENTION_DAYS: int = int(os.environ.get("OBJECT_LOCK_RETENTION_DAYS", "30"))

settings = Settings()
