import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from pydantic import BaseModel
from app.auth import get_current_user, get_supabase_admin
from app.b2 import upload_canon_reference
import io

router = APIRouter(prefix="/api/canons", tags=["Canons"])

class CanonResponse(BaseModel):
    id: str
    project_id: str
    text_rules: str
    created_at: str

@router.get("", response_model=List[CanonResponse])
async def list_canons(project_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Fetches all canons for the user's project."""
    supabase = get_supabase_admin()
    user_id = current_user["id"]
    
    if project_id:
        check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
        if not check_res.data:
            raise HTTPException(status_code=403, detail="Project not found or access denied")
    else:
        project_res = supabase.table("projects").select("id").eq("user_id", user_id).order("created_at", desc=False).limit(1).execute()
        if not project_res.data:
            raise HTTPException(status_code=404, detail="Default project not found")
        project_id = project_res.data[0]["id"]
    
    canons_res = supabase.table("canons").select("*").eq("project_id", project_id).order("created_at", desc=True).execute()
    return canons_res.data

@router.post("")
async def create_canon(
    text_rules: str = Form(...),
    project_id: Optional[str] = Form(None),
    images: List[UploadFile] = File(...),
    current_user: dict = Depends(get_current_user)
):
    """Creates a canon with text rules and locked reference images."""
    if not images:
        raise HTTPException(status_code=400, detail="At least one reference image is required.")
        
    supabase = get_supabase_admin()
    user_id = current_user["id"]
    
    if project_id:
        check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
        if not check_res.data:
            raise HTTPException(status_code=403, detail="Project not found or access denied")
    else:
        project_res = supabase.table("projects").select("id").eq("user_id", user_id).order("created_at", desc=False).limit(1).execute()
        if not project_res.data:
            raise HTTPException(status_code=404, detail="Project not found")
        project_id = project_res.data[0]["id"]
    
    # 2. Insert Canon Text Rules
    canon_res = supabase.table("canons").insert({
        "project_id": project_id,
        "text_rules": text_rules
    }).execute()
    
    canon_id = canon_res.data[0]["id"]
    
    # 3. Upload Reference Images & Insert rows
    for file in images:
        ext = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
        b2_key = f"canons/{current_user['id']}/{canon_id}/{uuid.uuid4().hex}.{ext}"
        
        file_bytes = await file.read()
        file_obj = io.BytesIO(file_bytes)
        
        # Upload to B2 with Object Lock
        upload_res = upload_canon_reference(file_obj, b2_key, file.content_type)
        locked_key = upload_res["b2_locked_key"]
        
        # Save to DB
        supabase.table("canon_references").insert({
            "canon_id": canon_id,
            "b2_locked_key": locked_key
        }).execute()
        
    return {"message": "Canon created successfully", "canon_id": canon_id}

@router.delete("/{canon_id}")
async def delete_canon(canon_id: str, current_user: dict = Depends(get_current_user)):
    """Deletes a canon. Verifies that the canon belongs to a project owned by the user."""
    supabase = get_supabase_admin()
    user_id = current_user["id"]
    
    # Check if canon exists and verify ownership via projects table
    canon_res = supabase.table("canons").select("project_id").eq("id", canon_id).execute()
    if not canon_res.data:
        raise HTTPException(status_code=404, detail="Canon not found")
        
    project_id = canon_res.data[0]["project_id"]
    
    check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
    if not check_res.data:
        raise HTTPException(status_code=403, detail="Access denied")
        
    # Delete the canon. Note: canon_references are cascade deleted by DB. B2 objects remain locked.
    res = supabase.table("canons").delete().eq("id", canon_id).execute()
    return {"message": "Canon deleted successfully"}
