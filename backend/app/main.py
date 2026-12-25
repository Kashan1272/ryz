import logging
import os
from contextlib import asynccontextmanager

from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

from .core import database
from .core.config import settings
from .core.middleware import install_security_middleware
from .routers import admin, public

log = logging.getLogger("uvicorn.error")


def create_app(connect_db: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI):
        if len(settings.admin_password) < 12:
            log.warning("ADMIN_PASSWORD is shorter than 12 characters; use a long random password in production.")
        if not os.getenv("SECRET_KEY"):
            log.warning("SECRET_KEY is not set; admin sessions will end whenever the server restarts.")
        if connect_db:
            if not os.getenv("MONGODB_URI"):
                # Names only (never values): spot typos like MONGO_URI or "MONGODB_URI " with a space.
                similar = sorted(repr(k) for k in os.environ if "MONGO" in k.upper() or "URI" in k.upper())
                log.error(
                    "MONGODB_URI is not set, so the API is trying mongodb://localhost:27017. "
                    "On Render: open the service > Environment and add MONGODB_URI (your MongoDB Atlas connection string). "
                    "Similar variable names found: %s",
                    ", ".join(similar) or "none",
                )
            try:
                database.connect()
                log.info("Connected to MongoDB (database: %s).", settings.mongodb_db)
            except Exception as exc:  # noqa: BLE001
                # Keep serving (health check stays green) and retry on the next requests.
                host = urlparse(settings.mongodb_uri).hostname or "?"  # host only, never the password
                log.error(
                    "Could not reach MongoDB at %s (%s). Check MONGODB_URI, the database user/password, and that "
                    "Atlas > Network Access allows 0.0.0.0/0. The API keeps running and retries every 30 s.",
                    host,
                    type(exc).__name__,
                )
        yield
        database.close()

    app = FastAPI(title="RYZ API", lifespan=lifespan, docs_url=None, redoc_url=None)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "X-Requested-With"],
    )
    install_security_middleware(app)

    @app.exception_handler(ServerSelectionTimeoutError)
    @app.exception_handler(ConnectionFailure)
    async def database_down(_: Request, exc: Exception):
        log.error("Database not reachable during a request (%s).", type(exc).__name__)
        return JSONResponse(
            {"detail": "The database is not reachable right now. Please try again in a minute."}, status_code=503
        )
    for router in [public.router, *admin.routers]:
        app.include_router(router)
    return app


app = create_app()
