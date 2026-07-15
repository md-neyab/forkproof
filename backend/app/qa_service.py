import os
import json
import base64
import logging
from typing import List, Tuple
from groq import AsyncGroq

logger = logging.getLogger(__name__)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

async def run_vision_qa(
    generated_image_bytes: bytes,
    mime_type: str,
    canon_text_rules: str,
    reference_images_bytes: List[bytes] = None
) -> Tuple[int, str]:
    """
    Runs a Vision QA check against Groq.
    Returns: (score [0-100], reason)
    Raises an Exception if the API call fails or crashes.
    """
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY is not set.")

    client = AsyncGroq(api_key=GROQ_API_KEY, timeout=20.0)

    prompt_text = (
        "You are a strict QA AI for an image generation pipeline. "
        "Your job is to evaluate if the newly generated image perfectly matches the provided Canon (rules and reference images). "
        f"Canon Rules:\n{canon_text_rules}\n\n"
        "Evaluate the new image out of 100. Be strict, BUT score using partial credit — "
        "evaluate each rule/element in the canon separately, and average/weight the score "
        "based on how many elements match, rather than giving 0 for any single mismatch. "
        "A generation matching most but not all canon elements should score in the 30-60 range, not 0. "
        "Return ONLY a JSON object with two keys: 'score' (integer 0-100) and 'reason' (string, brief explanation of failures if any, or why it passed)."
    )
    
    content = [
        {"type": "text", "text": prompt_text}
    ]
    
    if reference_images_bytes:
        content.append({"type": "text", "text": "Here are the reference images defining the visual style and character:"})
        for ref_bytes in reference_images_bytes:
            # We assume refs are jpeg for now
            content.append({
                "type": "image_url",
                "image_url": {
                    "url": f"data:image/jpeg;base64,{base64.b64encode(ref_bytes).decode('utf-8')}"
                }
            })
            
    content.append({"type": "text", "text": "Here is the NEW generated image to evaluate:"})
    content.append({
        "type": "image_url",
        "image_url": {
            "url": f"data:{mime_type};base64,{base64.b64encode(generated_image_bytes).decode('utf-8')}"
        }
    })

    messages = [
        {
            "role": "user",
            "content": content
        }
    ]

    try:
        response = await client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            messages=messages,
            temperature=0.2,
            response_format={"type": "json_object"}
        )
    except Exception as e:
        logger.error(f"Error calling Groq Vision API: {e}")
        raise

    raw_text = ""
    try:
        raw_text = response.choices[0].message.content
        result = json.loads(raw_text)
        score = int(result.get("score", 0))
        reason = str(result.get("reason", "No reason provided"))
        return score, reason
    except (KeyError, IndexError, json.JSONDecodeError, ValueError) as e:
        logger.error(f"Failed to parse Groq response: {e}. Raw response: {raw_text}")
        raise ValueError(f"Invalid response format from Groq: {e}")

async def rewrite_prompt(
    original_prompt: str,
    canon_text_rules: str,
    qa_reason: str
) -> str:
    """
    Rewrites an image generation prompt after a QA failure to ensure it is a clean, 
    highly descriptive scene that incorporates both the original intent and the 
    required canon rules, without conversational text.
    """
    if not GROQ_API_KEY:
        return original_prompt
        
    client = AsyncGroq(api_key=GROQ_API_KEY, timeout=10.0)
    
    system_prompt = (
        "You are an expert prompt engineer for text-to-image AI models. "
        "The previous image generation attempt failed QA. Your task is to write a NEW, "
        "CLEAN, and highly descriptive scene prompt that perfectly incorporates the user's "
        "original intent AND strictly enforces the Canon rules that were missed.\n\n"
        "RULES:\n"
        "1. Output ONLY the raw scene description. NO conversational text (e.g. 'Here is the prompt', 'Previous attempt failed', 'I fixed it').\n"
        "2. Make the prompt detailed and high-quality, especially if the original prompt was simple.\n"
        "3. Ensure ALL elements of the Canon Rules are explicitly described in the visual prompt."
    )
    
    user_message = (
        f"Original User Prompt: {original_prompt}\n\n"
        f"Canon Rules to Enforce: {canon_text_rules}\n\n"
        f"Why the previous attempt failed: {qa_reason}\n\n"
        "Write the new, optimized prompt now:"
    )
    
    try:
        response = await client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message}
            ],
            temperature=0.3,
            max_tokens=256
        )
        new_prompt = response.choices[0].message.content.strip()
        return new_prompt
    except Exception as e:
        logger.error(f"Prompt Rewrite Crash: {e}")
        return original_prompt
