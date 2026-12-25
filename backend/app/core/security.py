"""Admin sessions: an encrypted token carried only in an HttpOnly, Secure, SameSite=Strict cookie."""

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, Request, Response, status

from .config import settings

CSRF_HEADER = "X-Requested-With"
CSRF_VALUE = "ryz-admin"

# Fernet = AES-128-CBC encryption + HMAC-SHA256 authentication; the key is derived from SECRET_KEY.
_fernet = Fernet(base64.urlsafe_b64encode(hashlib.sha256(settings.secret_key.encode()).digest()))


def check_password(password: str) -> bool:
    if not settings.admin_password:
        return False
    return hmac.compare_digest(password.encode(), settings.admin_password.encode())


def issue_token(subject: str = "admin") -> str:
    payload = {"sub": subject, "jti": secrets.token_urlsafe(16), "iat": int(time.time())}
    return _fernet.encrypt(json.dumps(payload).encode()).decode()


def read_token(token: str, subject: str = "admin") -> Optional[dict]:
    try:
        data = json.loads(_fernet.decrypt(token.encode(), ttl=settings.token_ttl_hours * 3600))
    except (InvalidToken, ValueError, TypeError):
        return None
    return data if data.get("sub") == subject else None


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        settings.cookie_name,
        token,
        max_age=settings.token_ttl_hours * 3600,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.cookie_name, path="/", httponly=True, secure=settings.cookie_secure, samesite="strict"
    )


def require_csrf_header(request: Request) -> None:
    # Browsers only let our own pages send this custom header, so forged cross-site requests fail.
    if request.headers.get(CSRF_HEADER) != CSRF_VALUE:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Request blocked.")


def require_admin(request: Request) -> dict:
    require_csrf_header(request)
    data = read_token(request.cookies.get(settings.cookie_name, ""))
    if not data:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Sign in again.")
    return data


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"
