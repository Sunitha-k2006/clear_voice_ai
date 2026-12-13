import json
import time
from typing import Optional
import httpx
from jose import jwt, JWTError
from fastapi import HTTPException, Request, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.config.settings import get_settings
from app.auth.local_accounts import local_signing_key

_LOCAL_HOSTS = {"127.0.0.1", "::1", "testclient"}


def is_local_request(request: Request) -> bool:
    return bool(request.client and request.client.host in _LOCAL_HOSTS)

_jwks_cache: dict = {}
_jwks_fetched_at: float = 0
_JWKS_TTL = 3600

bearer = HTTPBearer(auto_error=False)

async def _get_jwks() -> dict:
    global _jwks_cache, _jwks_fetched_at
    if time.time() - _jwks_fetched_at < _JWKS_TTL and _jwks_cache:
        return _jwks_cache
    s = get_settings()
    url = f"https://cognito-idp.{s.cognito_region}.amazonaws.com/{s.cognito_user_pool_id}/.well-known/jwks.json"
    async with httpx.AsyncClient() as client:
        resp = await client.get(url, timeout=10)
        resp.raise_for_status()
        _jwks_cache = resp.json()
        _jwks_fetched_at = time.time()
    return _jwks_cache

async def verify_token(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Security(bearer),
) -> dict:
    s = get_settings()
    if not s.cognito_user_pool_id:
        if not is_local_request(request):
            raise HTTPException(status_code=503, detail="Authentication is not configured.")
        if credentials is None:
            return {"sub": "local-development-user", "email": "local@clearvoice.test", "name": "Local guest"}
        try:
            return jwt.decode(
                credentials.credentials,
                local_signing_key(),
                algorithms=["HS256"],
                issuer="clearvoice-local",
            )
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid or expired local account session.")
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = credentials.credentials
    try:
        header = jwt.get_unverified_header(token)
        jwks = await _get_jwks()
        key = next((k for k in jwks["keys"] if k["kid"] == header["kid"]), None)
        if not key:
            raise HTTPException(status_code=401, detail="Invalid token key.")
        claims = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            audience=s.cognito_client_id,
            issuer=f"https://cognito-idp.{s.cognito_region}.amazonaws.com/{s.cognito_user_pool_id}",
        )
        return claims
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")

def get_user_id(claims: dict) -> str:
    uid = claims.get("sub")
    if not uid:
        raise HTTPException(status_code=401, detail="Token missing user identity.")
    return uid
