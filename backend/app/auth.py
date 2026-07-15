"""
Forkproof — Auth Middleware
Verifies Supabase JWT tokens on protected endpoints.
Uses Supabase service-role key to validate tokens server-side.
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client, Client
from app.config import settings

# Bearer token extractor
security = HTTPBearer()

# Supabase admin client (service role — only used server-side for auth verification)
def get_supabase_admin() -> Client:
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> dict:
    """
    FastAPI dependency — extracts and verifies the Bearer JWT from the request.
    Returns the decoded user payload if valid.
    Raises 401 if token is missing, expired, or invalid.
    """
    token = credentials.credentials

    try:
        import httpx
        import asyncio

        url = f"{settings.SUPABASE_URL}/auth/v1/user"
        headers = {
            "apikey": settings.SUPABASE_ANON_KEY,
            "Authorization": f"Bearer {token}"
        }

        max_retries = 2
        attempt = 0
        last_exception = None

        while attempt <= max_retries:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.get(url, headers=headers)
                    resp.raise_for_status()
                    user_data = resp.json()
                    
                    user_id = user_data.get("id")
                    email = user_data.get("email", "")
                    
                    if not user_id:
                        raise ValueError("Invalid user payload from Supabase")
                        
                    return {
                        "id": user_id,
                        "email": email,
                    }
            except httpx.HTTPStatusError as e:
                # If Supabase directly returns 401/403, token is definitely invalid
                if e.response.status_code in [401, 403]:
                    print(f"[AUTH ERROR] Token genuinely invalid/expired. HTTP {e.response.status_code} from Supabase.")
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Invalid or expired token",
                    )
                last_exception = e
            except Exception as e:
                last_exception = e
            
            attempt += 1
            if attempt <= max_retries:
                print(f"[AUTH WARNING] Network issue verifying token (attempt {attempt}). Retrying...")
                await asyncio.sleep(0.5 * attempt)

        # If we exhausted retries
        print(f"[AUTH ERROR] Verification network failed after {max_retries} retries: {str(last_exception)}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed after retries (Supabase unreachable): {str(last_exception)}",
        )

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        print(f"Auth Exception: {e}")
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed: {str(e)}",
        )
