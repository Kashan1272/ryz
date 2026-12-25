from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

MAX_BODY_BYTES = 64 * 1024
# Registration carries a (client-compressed) payment screenshot.
UPLOAD_PATHS = {"/api/registrations": 3 * 1024 * 1024}

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-site",
    # The API only returns JSON/CSV, so it never needs to load or run anything.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
}


def install_security_middleware(app: FastAPI) -> None:
    @app.middleware("http")
    async def harden(request: Request, call_next):
        length = request.headers.get("content-length")
        limit = UPLOAD_PATHS.get(request.url.path, MAX_BODY_BYTES)
        if length and length.isdigit() and int(length) > limit:
            return JSONResponse({"detail": "Request is too large."}, status_code=413)
        if request.method in ("POST", "PATCH", "PUT") and "chunked" in request.headers.get("transfer-encoding", ""):
            return JSONResponse({"detail": "Request is too large."}, status_code=413)

        response = await call_next(request)
        for name, value in SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        if request.url.path.startswith("/api/admin"):
            response.headers["Cache-Control"] = "no-store"
        return response
