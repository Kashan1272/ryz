"""Run the API against an in-memory MongoDB (data is lost on exit). Run: python tests/dev_server.py"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
os.environ.setdefault("ADMIN_PASSWORD", "admin")

import mongomock  # noqa: E402
import uvicorn  # noqa: E402

from app.core import database  # noqa: E402
from app.main import create_app  # noqa: E402

database.connect(mongomock.MongoClient(tz_aware=True))

if __name__ == "__main__":
    uvicorn.run(create_app(connect_db=False), host="127.0.0.1", port=int(os.getenv("PORT", "8000")), server_header=False)
