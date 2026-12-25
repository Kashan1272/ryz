import os
import secrets
from dataclasses import dataclass, field
from typing import List

from dotenv import load_dotenv

load_dotenv()
# Render "Secret Files" are mounted here; a .env added there works like real environment variables.
load_dotenv("/etc/secrets/.env")


def _list(name: str, default: str) -> List[str]:
    return [v.strip().rstrip("/") for v in os.getenv(name, default).split(",") if v.strip()]


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


@dataclass(frozen=True)
class Settings:
    mongodb_uri: str = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    mongodb_db: str = os.getenv("MONGODB_DB", "ryz")
    admin_password: str = os.getenv("ADMIN_PASSWORD", "")
    secret_key: str = os.getenv("SECRET_KEY") or secrets.token_hex(32)
    token_ttl_hours: int = int(os.getenv("TOKEN_TTL_HOURS", "12"))
    # Secure cookies are only sent over HTTPS (browsers also treat http://localhost as secure).
    cookie_secure: bool = _bool("COOKIE_SECURE", True)
    login_max_attempts: int = int(os.getenv("LOGIN_MAX_ATTEMPTS", "5"))
    login_window_minutes: int = int(os.getenv("LOGIN_WINDOW_MINUTES", "15"))
    cors_origins: List[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:3000"))
    # Any local dev port (Vite moves to 3001, 3002... when 3000 is busy). Set to empty in production.
    cors_origin_regex: str = os.getenv("CORS_ORIGIN_REGEX", r"^http://(localhost|127\.0\.0\.1)(:\d+)?$")

    @property
    def cookie_name(self) -> str:
        # The __Host- prefix makes browsers refuse the cookie unless it is Secure, Path=/ and host-only.
        return "__Host-ryz_session" if self.cookie_secure else "ryz_session"


settings = Settings()
