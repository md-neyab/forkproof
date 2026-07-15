from fastapi import APIRouter, Request, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from app.config import settings
from supabase import create_client

router = APIRouter(prefix="/api/projects", tags=["projects"])
supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)

class CreateProjectRequest(BaseModel):
    name: str
    description: Optional[str] = ""

class UpdateProjectRequest(BaseModel):
    name: str
    description: Optional[str] = ""

from app.auth import get_current_user
from fastapi import Depends

@router.get("")
async def get_projects(user: dict = Depends(get_current_user)):
    user_id = user["id"]
    res = supabase.table("projects").select("*").eq("user_id", user_id).order("created_at", desc=False).execute()
    return res.data

@router.post("")
async def create_project(req: CreateProjectRequest, user: dict = Depends(get_current_user)):
    user_id = user["id"]
    data = {
        "user_id": user_id,
        "name": req.name,
        "description": req.description
    }
    res = supabase.table("projects").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create project")
    return res.data[0]

@router.put("/{project_id}")
async def update_project(project_id: str, req: UpdateProjectRequest, user: dict = Depends(get_current_user)):
    user_id = user["id"]
    
    # Ownership Check
    check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
    if not check_res.data:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Project not found or access denied")
        
    data = {
        "name": req.name,
        "description": req.description
    }
    res = supabase.table("projects").update(data).eq("id", project_id).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to update project")
    return res.data[0]
