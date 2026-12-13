import hashlib
import hmac
import secrets
import sqlite3
import time
import uuid
from contextlib import closing
from pathlib import Path

from jose import jwt

from app.config.settings import get_settings

_ITERATIONS = 310_000
_ISSUER = "clearvoice-local"


def _connect() -> sqlite3.Connection:
    database = Path(get_settings().local_auth_db)
    database.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database, timeout=15)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """CREATE TABLE IF NOT EXISTS local_users (
            user_id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            salt BLOB NOT NULL,
            password_hash BLOB NOT NULL,
            created_at INTEGER NOT NULL
        )"""
    )
    connection.execute(
        """CREATE TABLE IF NOT EXISTS local_auth_metadata (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            signing_key BLOB NOT NULL
        )"""
    )
    connection.execute(
        "INSERT OR IGNORE INTO local_auth_metadata (id, signing_key) VALUES (1, ?)",
        (secrets.token_bytes(32),),
    )
    connection.commit()
    return connection


def local_signing_key() -> bytes:
    with closing(_connect()) as connection:
        row = connection.execute("SELECT signing_key FROM local_auth_metadata WHERE id = 1").fetchone()
        return bytes(row["signing_key"])


def _issue_token(user: sqlite3.Row) -> str:
    now = int(time.time())
    return jwt.encode(
        {
            "sub": user["user_id"],
            "email": user["email"],
            "name": user["name"],
            "iss": _ISSUER,
            "iat": now,
            "exp": now + 60 * 60 * 24 * 14,
        },
        local_signing_key(),
        algorithm="HS256",
    )


def _auth_response(user: sqlite3.Row) -> dict:
    return {
        "access_token": _issue_token(user),
        "user": {"id": user["user_id"], "email": user["email"], "name": user["name"]},
    }


def create_local_account(name: str, email: str, password: str) -> dict:
    name = name.strip()
    email = email.strip().casefold()
    if not name or len(name) > 120:
        raise ValueError("Enter a name between 1 and 120 characters.")
    if len(email) > 254 or "@" not in email:
        raise ValueError("Enter a valid email address.")
    if len(password) < 8 or len(password) > 128:
        raise ValueError("Password must be between 8 and 128 characters.")

    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _ITERATIONS)
    user_id = str(uuid.uuid4())
    with closing(_connect()) as connection:
        try:
            connection.execute(
                "INSERT INTO local_users (user_id, email, name, salt, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, email, name, salt, password_hash, int(time.time())),
            )
            connection.commit()
        except sqlite3.IntegrityError as exc:
            raise ValueError("An account with this email already exists.") from exc
        user = connection.execute("SELECT * FROM local_users WHERE user_id = ?", (user_id,)).fetchone()
        return _auth_response(user)


def authenticate_local_account(email: str, password: str) -> dict:
    email = email.strip().casefold()
    with closing(_connect()) as connection:
        user = connection.execute("SELECT * FROM local_users WHERE email = ?", (email,)).fetchone()
        if user is None:
            raise ValueError("Incorrect email or password.")
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes(user["salt"]), _ITERATIONS)
        if not hmac.compare_digest(candidate, bytes(user["password_hash"])):
            raise ValueError("Incorrect email or password.")
        return _auth_response(user)
