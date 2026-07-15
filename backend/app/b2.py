"""
Forkproof — Backblaze B2 Client
Provides a configured boto3 S3-compatible client for B2 operations.
All B2 calls go through this module — never call boto3 directly in routes.
"""

import boto3
from botocore.client import Config
from app.config import settings

# B2 S3-compatible endpoint
B2_ENDPOINT = "https://s3.us-east-005.backblazeb2.com"


def get_b2_client():
    """Returns a configured boto3 S3 client pointed at Backblaze B2."""
    return boto3.client(
        "s3",
        endpoint_url=B2_ENDPOINT,
        aws_access_key_id=settings.B2_KEY_ID,
        aws_secret_access_key=settings.B2_APP_KEY,
        config=Config(signature_version="s3v4"),
        region_name="us-east-005",
    )


def get_bucket_name() -> str:
    return settings.B2_BUCKET_NAME


def generate_presigned_url(key: str, expires_in: int = 3600) -> str:
    """Generates a presigned GET URL for a given B2 object key."""
    if not key:
        return ""
    client = get_b2_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": get_bucket_name(), "Key": key, "ResponseCacheControl": "private, max-age=3300"},
        ExpiresIn=expires_in
    )


def copy_and_lock_asset(source_key: str, release_key: str) -> dict:
    """
    Copies an object to a new key and applies a B2 Object Lock (GOVERNANCE mode).
    Returns a dict with the new key and the lock expiration date.
    """
    import datetime
    from app.config import settings

    client = get_b2_client()
    bucket = get_bucket_name()

    retention_days = settings.OBJECT_LOCK_RETENTION_DAYS
    lock_until = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=retention_days)

    client.copy_object(
        Bucket=bucket,
        Key=release_key,
        CopySource={"Bucket": bucket, "Key": source_key},
        ObjectLockMode="GOVERNANCE",
        ObjectLockRetainUntilDate=lock_until
    )

    return {
        "b2_release_key": release_key,
        "object_lock_until": lock_until.isoformat()
    }


def upload_canon_reference(file_obj, key: str, content_type: str) -> dict:
    """
    Uploads a new Canon reference image directly with Object Lock (GOVERNANCE mode).
    Returns the key and lock expiration date.
    """
    import datetime
    from app.config import settings

    client = get_b2_client()
    bucket = get_bucket_name()

    retention_days = settings.OBJECT_LOCK_RETENTION_DAYS
    lock_until = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=retention_days)

    client.put_object(
        Bucket=bucket,
        Key=key,
        Body=file_obj,
        ContentType=content_type,
        ObjectLockMode="GOVERNANCE",
        ObjectLockRetainUntilDate=lock_until
    )

    return {
        "b2_locked_key": key,
        "object_lock_until": lock_until.isoformat()
    }
