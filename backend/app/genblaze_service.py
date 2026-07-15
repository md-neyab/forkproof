"""
Forkproof — Genblaze Service
Wraps the Genblaze SDK and handles generation + B2 storage.
"""

import io
import uuid
import datetime
from genblaze import Pipeline
from genblaze_nvidia import NvidiaImageProvider
from app.config import settings
from app.b2 import get_b2_client, get_bucket_name
from app.state import generation_status
import app.providers.hf_free_provider as hfp

# Initialize the provider using NVIDIA NIM API Key
# If the key is missing (e.g. not set in .env yet), we let it fail gracefully during invocation
provider_nvidia = NvidiaImageProvider(
    api_key=settings.NVIDIA_NIM_API_KEY,
    http_timeout=40.0,
    nvcf_timeout=40.0
) if settings.NVIDIA_NIM_API_KEY else None

try:
    provider_hf = hfp.HFFreeProvider()
except Exception:
    provider_hf = None

async def generate_and_store(prompt: str, modality: str, user_id: str, tracking_id: str = None, canon_id: str = None, preferred_provider: str = "auto") -> dict:
    """
    1. Generates media using Genblaze + NVIDIA NIM / Hugging Face Free with Fallback chain.
    2. Uploads the generated asset to B2 (draft path).
    3. Returns the B2 URL, manifest hash, and provider info.
    """
    if not provider_nvidia and not provider_hf:
        raise ValueError("Both NVIDIA and Hugging Face providers are unavailable (missing keys).")

    # Select model based on modality
    attempts = []
    if modality == "video":
        if provider_nvidia:
            attempts.append({"provider": provider_nvidia, "model": "stabilityai/stable-video-diffusion"})
    else:
        nvidia_attempt = {"provider": provider_nvidia, "model": "black-forest-labs/flux.1-dev"}
        hf_attempt = {"provider": provider_hf, "model": "black-forest-labs/FLUX.1-schnell"}
        
        if preferred_provider == "nvidia-image" and provider_nvidia:
            attempts.append(nvidia_attempt)
            if provider_hf: attempts.append(hf_attempt)
        elif preferred_provider == "hf-free" and provider_hf:
            attempts.append(hf_attempt)
            if provider_nvidia: attempts.append(nvidia_attempt)
        else: # "auto" or fallback
            if provider_nvidia: attempts.append(nvidia_attempt)
            if provider_hf: attempts.append(hf_attempt)
            
    if not attempts:
        raise ValueError(f"No providers available for modality: {modality}")

    import asyncio
    from app.auth import get_supabase_admin
    from app.qa_service import run_vision_qa
    import urllib.request
    import os
    import urllib.parse
    
    canon_text_rules = None
    canon_reference_urls = []
    
    if canon_id:
        supabase = get_supabase_admin()
        # Fetch canon rules
        try:
            res_canon = supabase.table("canons").select("text_rules").eq("id", canon_id).single().execute()
            canon_text_rules = res_canon.data["text_rules"]
            
            res_refs = supabase.table("canon_references").select("b2_locked_key").eq("canon_id", canon_id).execute()
            canon_reference_urls = [r["b2_locked_key"] for r in res_refs.data]
        except Exception as e:
            print(f"Warning: Failed to fetch canon details for {canon_id}: {e}")
            canon_text_rules = None
    
    max_qa_attempts = 3 if canon_text_rules else 1
    qa_attempts_done = 0
    consecutive_qa_crashes = 0
    
    last_error = None
    final_successful_model = None
    final_successful_provider = None
    final_asset_url = None
    final_manifest_hash = None
    final_b2_key = None
    final_media_type = None
    final_file_bytes = None
    
    final_qa_score = None
    final_qa_reason = None
    final_status = "draft"
    
    while qa_attempts_done < max_qa_attempts:
        if qa_attempts_done > 0 and tracking_id and tracking_id in generation_status:
            generation_status[tracking_id]["status_text"] = f"Retrying generation (Attempt {qa_attempts_done + 1}/{max_qa_attempts})..."

        successful_model = None
        successful_provider = None
        asset = None
        manifest_hash = None

        current_prompt = prompt
        if qa_attempts_done > 0 and final_qa_reason:
            from app.qa_service import rewrite_prompt
            # Generate a clean scene description using LLM
            current_prompt = await rewrite_prompt(prompt, canon_text_rules, final_qa_reason)
            print(f"\n--- RETRY ATTEMPT {qa_attempts_done + 1} PROMPT ---")
            print(f"Old Prompt: {prompt}")
            print(f"New Clean Prompt: {current_prompt}")
            print("---------------------------------------\n")

        for i, attempt in enumerate(attempts):
            prov = attempt["provider"]
            model = attempt["model"]
            
            if i > 0 and tracking_id and tracking_id in generation_status and qa_attempts_done == 0:
                generation_status[tracking_id]["status_text"] = "Optimizing — trying an alternate model/provider..."
                
            pipeline = Pipeline().step(
                provider=prov,
                model=model,
                prompt=current_prompt,
                modality=modality
            )
            
            try:
                result = await asyncio.wait_for(asyncio.to_thread(pipeline.invoke), timeout=40.0)
                
                if not result.succeeded_steps():
                    last_error = f"Model {model} failed: Pipeline returned no successful steps"
                    print(f"Fallback warning: {last_error}")
                    continue
                
                asset = result.succeeded_steps()[-1].assets[0]
                manifest_hash = result.manifest.canonical_hash
            
                if not asset or not asset.url:
                    last_error = f"Model {model} failed: No asset returned."
                    continue
                    
                successful_model = model
                successful_provider = prov.name
                break
                
            except asyncio.TimeoutError:
                last_error = f"Model {model} timed out after 40 seconds strictly enforced limit."
                print(f"Fallback warning: {last_error}")
                continue
            except Exception as e:
                last_error = f"Model {model} raised exception: {str(e)}"
                print(f"Fallback warning: {last_error}")
                continue

        if not successful_model:
            if qa_attempts_done == 0:
                raise ValueError(f"All models failed on first attempt. Last error: {last_error}")
            else:
                break # Previous attempt was better than nothing

        # Read the local file generated by Genblaze
        with urllib.request.urlopen(asset.url) as f:
            file_bytes = f.read()
        print(f"\n[DEBUG] Downloaded generated image bytes: {len(file_bytes)} bytes for attempt {qa_attempts_done + 1}\n")
        try:
            parsed_url = urllib.parse.urlparse(asset.url)
            local_path = urllib.request.url2pathname(parsed_url.path)
            if os.path.exists(local_path):
                os.remove(local_path)
        except Exception as e:
            print(f"Warning: Failed to cleanup local file {asset.url}: {e}")

        # Update final pointers for this run
        final_successful_model = successful_model
        final_successful_provider = successful_provider
        final_manifest_hash = manifest_hash
        final_media_type = asset.media_type
        final_file_bytes = file_bytes
        
        # QA Logic
        if not canon_text_rules:
            break
            
        if tracking_id and tracking_id in generation_status:
            generation_status[tracking_id]["status_text"] = "Checking against Canon..."
            
        try:
            # Download reference images to memory
            ref_bytes_list = []
            if canon_reference_urls:
                b2_client = get_b2_client()
                bucket = get_bucket_name()
                for ref_url in canon_reference_urls:
                    buf = io.BytesIO()
                    b2_client.download_fileobj(bucket, ref_url, buf)
                    ref_bytes_list.append(buf.getvalue())
            
            score, reason = await run_vision_qa(
                file_bytes,
                asset.media_type or ("image/jpeg" if ext == "jpg" else "image/png"),
                canon_text_rules,
                ref_bytes_list
            )
            
            consecutive_qa_crashes = 0
            final_qa_score = score
            final_qa_reason = reason
            
            if score >= 80:
                final_status = "passed_qa"
                break
            else:
                qa_attempts_done += 1
                if qa_attempts_done >= max_qa_attempts:
                    final_status = "rejected"
                    break
        except Exception as e:
            import traceback
            import httpx
            print(f"QA Crash Type: {type(e).__name__}")
            print(f"QA Crash Message: {str(e)}")
            if isinstance(e, httpx.HTTPStatusError):
                print(f"HTTP Response Text: {e.response.text}")
            print(f"QA Crash Traceback:\n{traceback.format_exc()}")
            consecutive_qa_crashes += 1
            if consecutive_qa_crashes >= 2:
                print("QA API crashed consecutively. Falling back to draft status.")
                final_status = "draft"
                break
            qa_attempts_done += 1

    # Upload to Backblaze B2 (final choice)
    ext = "jpg" if modality == "image" else "mp4" # fallback
    if final_media_type == "image/png":
        ext = "png"
    elif final_media_type == "image/jpeg":
        ext = "jpg"
    
    b2_key = f"temp/{user_id}/{uuid.uuid4().hex}.{ext}"
    b2_client = get_b2_client()
    bucket = get_bucket_name()
    
    file_obj = io.BytesIO(final_file_bytes)
    b2_client.upload_fileobj(
        file_obj,
        bucket,
        b2_key,
        ExtraArgs={
            "ContentType": final_media_type or f"{modality}/{ext}"
        }
    )

    return {
        "b2_asset_key": b2_key,
        "manifest_hash": final_manifest_hash,
        "provider": final_successful_provider,
        "model": final_successful_model,
        "modality": modality,
        "qa_score": final_qa_score,
        "qa_reason": final_qa_reason,
        "retry_count": qa_attempts_done if qa_attempts_done < max_qa_attempts else qa_attempts_done - 1,
        "status": final_status,
        "final_prompt": current_prompt if current_prompt != prompt else None
    }
