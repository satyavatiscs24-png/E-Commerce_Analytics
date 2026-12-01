import os
from dataclasses import dataclass
from typing import Optional, Set
import jwt
from jwt import PyJWKClient, PyJWTError
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_bearer_scheme = HTTPBearer(auto_error=False)
_jwks_client: Optional[PyJWKClient] = None
_jwks_url_cached: Optional[str] = None


@dataclass(frozen=True)
class AdminUser:
    user_id: str
    email: str


def is_studio_readonly() -> bool:
    """Fail-closed: STUDIO_READONLY defaults to true unless explicitly disabled."""
    val = os.environ.get("STUDIO_READONLY", "true").strip().lower()
    return val not in ("false", "0", "no")


def get_supabase_url() -> str:
    return os.environ.get("SUPABASE_URL", "").strip().rstrip("/")


def get_admin_emails() -> Set[str]:
    raw = os.environ.get("ADMIN_EMAILS", "")
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


def get_jwks_client(supabase_url: str) -> PyJWKClient:
    global _jwks_client, _jwks_url_cached
    jwks_url = f"{supabase_url}/auth/v1/.well-known/jwks.json"
    if _jwks_client is None or _jwks_url_cached != jwks_url:
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, lifespan=300)
        _jwks_url_cached = jwks_url
    return _jwks_client


def require_cleaning_admin(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> AdminUser:
    # 1. Server-side kill switch (always checked first; fail-closed by default)
    if is_studio_readonly():
        raise HTTPException(
            status_code=403,
            detail="Cleaning Studio is in read-only mode (STUDIO_READONLY=true).",
        )

    # 2. Require Bearer token
    if not creds or creds.scheme.lower() != "bearer" or not creds.credentials.strip():
        raise HTTPException(
            status_code=401,
            detail="Authentication required: missing Bearer access token.",
        )

    # 3. Fail-closed if SUPABASE_URL is not configured
    supabase_url = get_supabase_url()
    if not supabase_url:
        raise HTTPException(
            status_code=503,
            detail="Authentication service is not configured on the backend (SUPABASE_URL missing).",
        )

    # 4. Verify JWT signature via Supabase JWKS + expiry, issuer, audience
    token = creds.credentials.strip()
    try:
        jwks_client = get_jwks_client(supabase_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=f"{supabase_url}/auth/v1",
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except PyJWTError as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Invalid or expired access token: {exc}",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Token verification failed: {exc}",
        )

    # 5. Enforce ADMIN_EMAILS allowlist (fail-closed if empty)
    admin_emails = get_admin_emails()
    if not admin_emails:
        raise HTTPException(
            status_code=403,
            detail="Authorization denied: ADMIN_EMAILS allowlist is not configured.",
        )

    email = (claims.get("email") or "").strip().lower()
    if not email or email not in admin_emails:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: your account is not authorized for Cleaning Studio write operations.",
        )

    return AdminUser(user_id=str(claims["sub"]), email=email)
