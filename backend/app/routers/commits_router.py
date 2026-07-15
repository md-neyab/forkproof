"""
Forkproof — Commits Router
Handles fetching history and generating presigned URLs for assets.
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from app.auth import get_current_user, get_supabase_admin
from app.b2 import generate_presigned_url
from typing import Optional

router = APIRouter(prefix="/api/commits", tags=["Commits"])

def append_presigned_url(commit: dict) -> dict:
    """Appends a presigned_url field to the commit dict based on b2_asset_key or b2_release_key."""
    key = commit.get("b2_release_key") or commit.get("b2_asset_key")
    if key:
        commit["presigned_url"] = generate_presigned_url(key, expires_in=3600)
    return commit

@router.get("")
async def get_commits(
    project_id: Optional[str] = Query(None),
    modality: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    limit: int = Query(50),
    user: dict = Depends(get_current_user)
):
    """Fetches user's commits with optional filtering. Appends presigned URLs."""
    user_id = user["id"]
    supabase = get_supabase_admin()
    
    if project_id:
        check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
        if not check_res.data:
            raise HTTPException(status_code=403, detail="Project not found or access denied")
    else:
        project_res = supabase.table("projects").select("id").eq("user_id", user_id).order("created_at", desc=False).limit(1).execute()
        if not project_res.data:
            return {"commits": []}
        project_id = project_res.data[0]["id"]
    
    query = supabase.table("commits").select("*").eq("user_id", user_id).eq("project_id", project_id)
    
    if modality and modality != "all":
        query = query.eq("modality", modality.lower())
    if status_filter and status_filter != "all":
        query = query.eq("status", status_filter.lower())
        
    query = query.order("created_at", desc=True).limit(limit)
    
    res = query.execute()
    commits = [append_presigned_url(c) for c in res.data]
    
    return {"commits": commits}

@router.get("/{commit_id}")
async def get_commit(
    commit_id: str,
    user: dict = Depends(get_current_user)
):
    """Fetches a single commit by ID with explicit ownership/access checks."""
    supabase = get_supabase_admin()
    
    res = supabase.table("commits").select("*").eq("id", commit_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Commit not found")
        
    commit = res.data[0]
    
    # Ownership Check (Bypass RLS)
    # If not approved AND not the owner -> 403 Access Denied
    if commit["status"] != "approved" and commit["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
        
    return {"commit": append_presigned_url(commit)}

@router.get("/{commit_id}/forks")
async def get_commit_forks(
    commit_id: str,
    user: dict = Depends(get_current_user)
):
    """Fetches all commits that were forked from this commit."""
    supabase = get_supabase_admin()
    
    # We only show forks owned by the user
    res = supabase.table("commits").select("*").eq("parent_commit_id", commit_id).eq("user_id", user["id"]).order("created_at", desc=True).execute()
    
    forks = [append_presigned_url(c) for c in res.data]
    return {"forks": forks}

@router.get("/{commit_id}/presigned-url")
async def get_commit_presigned_url(
    commit_id: str,
    user: dict = Depends(get_current_user)
):
    """Generates a temporary presigned URL for a specific commit's asset."""
    supabase = get_supabase_admin()
    
    # 1. Fetch the commit
    res = supabase.table("commits").select("*").eq("id", commit_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Commit not found")
        
    commit = res.data[0]
    
    # 2. Check access (owner or approved)
    if commit["status"] != "approved" and commit["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
        
    if not commit.get("b2_asset_key"):
        raise HTTPException(status_code=404, detail="No asset found for this commit")
        
    # 3. Generate presigned URL
    key = commit.get("b2_release_key") or commit["b2_asset_key"]
    url = generate_presigned_url(key, expires_in=3600)
    return {"url": url}

@router.get("/{commit_id}/download")
async def download_commit_asset(
    commit_id: str,
    user: dict = Depends(get_current_user)
):
    """Generates a presigned URL that forces the browser to download the file."""
    supabase = get_supabase_admin()
    
    res = supabase.table("commits").select("*").eq("id", commit_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Commit not found")
        
    commit = res.data[0]
    
    if commit["status"] != "approved" and commit["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
        
    if not commit.get("b2_asset_key"):
        raise HTTPException(status_code=404, detail="No asset found for this commit")
        
    from app.b2 import get_b2_client, get_bucket_name
    client = get_b2_client()
    
    key = commit.get("b2_release_key") or commit["b2_asset_key"]
    # Extract extension from key
    ext = key.split('.')[-1]
    filename = f"forkproof-{commit['id'][:8]}.{ext}"
    
    url = client.generate_presigned_url(
        "get_object",
        Params={
            "Bucket": get_bucket_name(), 
            "Key": key,
            "ResponseContentDisposition": f'attachment; filename="{filename}"'
        },
        ExpiresIn=3600
    )
    
    return {"url": url}

@router.post("/{commit_id}/approve")
async def approve_commit(
    commit_id: str,
    user: dict = Depends(get_current_user)
):
    """Approves a commit, copies asset to releases/, and applies B2 Object Lock."""
    supabase = get_supabase_admin()
    
    res = supabase.table("commits").select("*").eq("id", commit_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Commit not found")
        
    commit = res.data[0]
    
    if commit["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied. You can only approve your own commits.")
        
    if commit["status"] == "approved":
        raise HTTPException(status_code=400, detail="Commit is already approved.")
        
    if not commit.get("b2_asset_key"):
        raise HTTPException(status_code=400, detail="Cannot approve commit without an asset.")
        
    source_key = commit["b2_asset_key"]
    ext = source_key.split('.')[-1]
    release_key = f"releases/{user['id']}/{commit_id}.{ext}"
    
    from app.b2 import copy_and_lock_asset
    
    try:
        lock_info = copy_and_lock_asset(source_key, release_key)
    except Exception as e:
        print(f"B2 Copy/Lock failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to lock asset in B2.")
        
    # Update database
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    
    update_data = {
        "status": "approved",
        "b2_release_key": lock_info["b2_release_key"],
        "object_lock_until": lock_info["object_lock_until"],
        "approved_at": now
    }
    
    update_res = supabase.table("commits").update(update_data).eq("id", commit_id).execute()
    
    if not update_res.data:
        raise HTTPException(status_code=500, detail="Failed to update commit status in database.")
        
    return {"status": "success", "commit": append_presigned_url(update_res.data[0])}
