import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
            database.connect()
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
    for router in [public.router, *admin.routers]:
        app.include_router(router)
    return app


app = create_app()
