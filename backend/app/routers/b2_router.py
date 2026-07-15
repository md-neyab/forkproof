"""
Forkproof — Phase 2: Backblaze B2 Routes
Test endpoint to verify B2 connection is working.
Production routes (upload/download/object-lock) will be added in Phase 3+.
"""

import uuid
from fastapi import APIRouter, Depends, HTTPException
from botocore.exceptions import ClientError, NoCredentialsError
from app.b2 import get_b2_client, get_bucket_name
from app.auth import get_current_user

router = APIRouter(prefix="/api/b2", tags=["b2"])


@router.get("/test")
async def test_b2_connection(current_user: dict = Depends(get_current_user)):
    """
    Phase 2 — B2 connectivity test (protected endpoint).
    Uploads a tiny test file to B2 and verifies the connection.
    Returns the file key on success.
    """
    b2 = get_b2_client()
    bucket = get_bucket_name()

    if not bucket:
        raise HTTPException(
            status_code=500,
            detail="B2_BUCKET_NAME is not set in .env — please add it.",
        )

    test_key = f"_system/connection-test-{uuid.uuid4().hex[:8]}.txt"
    test_content = b"Forkproof B2 connection test OK"

    try:
        # Upload a tiny test file
        b2.put_object(
            Bucket=bucket,
            Key=test_key,
            Body=test_content,
            ContentType="text/plain",
        )

        # Immediately delete it (no need to keep test files)
        b2.delete_object(Bucket=bucket, Key=test_key)

        return {
            "status": "ok",
            "message": "B2 connection successful — upload + delete test passed",
            "bucket": bucket,
            "test_key": test_key,
        }

    except NoCredentialsError:
        raise HTTPException(
            status_code=500,
            detail="B2 credentials not found — check B2_KEY_ID and B2_APP_KEY in .env",
        )
    except ClientError as e:
        raise HTTPException(
            status_code=500,
            detail=f"B2 error: {e.response['Error']['Message']}",
        )
