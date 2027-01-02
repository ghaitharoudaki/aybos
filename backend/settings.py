"""The settings of this computer. They come from the .env file."""

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

# On Windows "localhost" first tries an address that PostgreSQL may not use. That costs two
# seconds for every connection, and 127.0.0.1 does not.
DATABASE_URL = os.getenv("DATABASE_URL", "").replace("@localhost", "@127.0.0.1")
JWT_SECRET = os.getenv("JWT_SECRET", "")
PORT = int(os.getenv("PORT", "3000"))
STORE_TIME_ZONE = os.getenv("STORE_TIME_ZONE", "Asia/Damascus")

if not DATABASE_URL:
    sys.exit("DATABASE_URL is missing. Copy .env.example to .env and fill it in.")
if len(JWT_SECRET) < 32:
    sys.exit("JWT_SECRET in .env needs at least 32 characters.")
