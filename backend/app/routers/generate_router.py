"""
Forkproof — Generate Router
Handles AI generation requests from the frontend.
"""

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
import asyncio
from pydantic import BaseModel, Field
from typing import Optional
from app.auth import get_current_user, get_supabase_admin
from app.genblaze_service import generate_and_store
from app.state import generation_status

router = APIRouter(prefix="/api/generate", tags=["Generate"])

class GenerateRequest(BaseModel):
    prompt: str = Field(..., max_length=1000)
    modality: str = Field(default="image", pattern="^(image|video)$")
    parent_commit_id: Optional[str] = None
    canon_id: Optional[str] = None
    project_id: Optional[str] = None
    preferred_provider: Optional[str] = "auto"
    note: Optional[str] = Field(None, max_length=500)
    tracking_id: Optional[str] = None

@router.get("/status/{tracking_id}")
async def get_generation_status(tracking_id: str, user: dict = Depends(get_current_user)):
    user_id = user["id"]
    if tracking_id not in generation_status:
        return {"status_text": None}
    
    status_info = generation_status[tracking_id]
    if status_info.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
        
    return {"status_text": status_info.get("status_text")}

async def cleanup_tracking_id(tracking_id: str):
    await asyncio.sleep(60)
    if tracking_id in generation_status:
        del generation_status[tracking_id]

@router.post("")
async def generate_media(
    req: GenerateRequest,
    background_tasks: BackgroundTasks,
    user: dict = Depends(get_current_user)
):
    user_id = user["id"]
    supabase = get_supabase_admin()

    project_id = req.project_id
    if project_id:
        # Ownership check
        check_res = supabase.table("projects").select("id").eq("id", project_id).eq("user_id", user_id).execute()
        if not check_res.data:
            raise HTTPException(status_code=403, detail="Project not found or access denied")
    else:
        # Fallback to default project
        res = supabase.table("projects").select("id").eq("user_id", user_id).order("created_at", desc=False).limit(1).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No default project found")
        project_id = res.data[0]["id"]

    # 2. Call Genblaze Pipeline (Generates + Uploads to B2)
    if req.tracking_id:
        generation_status[req.tracking_id] = {
            "user_id": user_id,
            "status_text": "Generating... this can take 15-30 seconds"
        }
        
    try:
        gen_result = await generate_and_store(
            prompt=req.prompt, 
            modality=req.modality, 
            user_id=user_id, 
            tracking_id=req.tracking_id, 
            canon_id=req.canon_id,
            preferred_provider=req.preferred_provider
        )
    except Exception as e:
        if req.tracking_id:
            background_tasks.add_task(cleanup_tracking_id, req.tracking_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Generation failed: {str(e)}"
        )

    # 3. Insert into commits table
    commit_data = {
        "user_id": user_id,
        "project_id": project_id,
        "parent_commit_id": req.parent_commit_id,
        "canon_id": req.canon_id,
        "modality": req.modality,
        "prompt": req.prompt,
        "final_prompt": gen_result.get("final_prompt"),
        "note": req.note,
        "provider": gen_result.get("provider"),
        "model": gen_result.get("model"),
        "b2_asset_key": gen_result.get("b2_asset_key"),
        "manifest_hash": gen_result.get("manifest_hash"),
        "qa_score": gen_result.get("qa_score"),
        "qa_reason": gen_result.get("qa_reason"),
        "retry_count": gen_result.get("retry_count", 0),
        "status": gen_result.get("status", "draft")
    }

    insert_res = supabase.table("commits").insert(commit_data).execute()
    if not insert_res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save commit in database"
        )
        
    commit = insert_res.data[0]
    
    # 4. Generate presigned URL for immediate rendering
    from app.b2 import generate_presigned_url
    if commit.get("b2_asset_key"):
        commit["presigned_url"] = generate_presigned_url(commit["b2_asset_key"], expires_in=3600)

    if req.tracking_id:
        background_tasks.add_task(cleanup_tracking_id, req.tracking_id)

    return {
        "status": "success",
        "commit": commit
    }
