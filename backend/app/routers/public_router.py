"""
Forkproof — Public Router
Handles unauthenticated endpoints, such as the public verification page.
"""

from fastapi import APIRouter, HTTPException
from app.auth import get_supabase_admin
from app.b2 import generate_presigned_url

router = APIRouter(prefix="/api/public", tags=["Public"])

@router.get("/verify/{commit_id}")
async def verify_commit(commit_id: str):
    """
    Fetches whitelisted details for a publicly verified commit.
    Returns 404 if the commit doesn't exist or isn't approved.
    """
    supabase = get_supabase_admin()
    
    res = supabase.table("commits").select("*").eq("id", commit_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Commit not found or not approved")
        
    commit = res.data[0]
    
    if commit["status"] != "approved":
        raise HTTPException(status_code=404, detail="Commit not found or not approved")
        
    if not commit.get("b2_release_key"):
        raise HTTPException(status_code=404, detail="No verified asset found for this commit")
        
    # Generate presigned URL using the release key
    presigned_url = generate_presigned_url(commit["b2_release_key"], expires_in=3600)
    
    # Whitelist fields to return
    safe_commit = {
        "id": commit["id"],
        "prompt": commit["prompt"],
        "note": commit.get("note"),
        "provider": commit["provider"],
        "model": commit["model"],
        "created_at": commit["created_at"],
        "approved_at": commit["approved_at"],
        "manifest_hash": commit["manifest_hash"],
        "presigned_url": presigned_url
    }
    
    return {"commit": safe_commit}
