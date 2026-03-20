"""
Auth Service — JWT token generation, password hashing, user CRUD.
=================================================================
Stores users in a JSON file (like the inventory store).
Uses python-jose for JWT and passlib+bcrypt for password hashing.
"""

import json
import os
import uuid
from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext
from dotenv import load_dotenv

load_dotenv()

# ── Config ──────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "greentech-super-secret-key-change-in-production-2024")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# ── Password Hashing ───────────────────────────────────────────────
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ── Data file ──────────────────────────────────────────────────────
USERS_FILE = os.path.join(
    os.path.dirname(os.path.dirname(__file__)), "data", "users.json"
)


def _read_users() -> dict:
    """Read users from JSON file."""
    try:
        with open(USERS_FILE, "r") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"users": []}


def _write_users(data: dict) -> None:
    """Persist users to disk."""
    os.makedirs(os.path.dirname(USERS_FILE), exist_ok=True)
    with open(USERS_FILE, "w") as f:
        json.dump(data, f, indent=2)


# ── Password Utils ─────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


# ── JWT Utils ──────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT token. Returns payload or None."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None


# ── User CRUD ──────────────────────────────────────────────────────

def get_user_by_username(username: str) -> Optional[dict]:
    """Find a user by username (case-insensitive)."""
    data = _read_users()
    for user in data.get("users", []):
        if user["username"].lower() == username.lower():
            return user
    return None


def get_user_by_email(email: str) -> Optional[dict]:
    """Find a user by email (case-insensitive)."""
    data = _read_users()
    for user in data.get("users", []):
        if user["email"].lower() == email.lower():
            return user
    return None


def get_user_by_id(user_id: str) -> Optional[dict]:
    """Find a user by ID."""
    data = _read_users()
    for user in data.get("users", []):
        if user["id"] == user_id:
            return user
    return None


def create_user(username: str, email: str, password: str, full_name: str = None) -> dict:
    """Create a new user. Raises ValueError if username/email already taken."""
    if get_user_by_username(username):
        raise ValueError("Username already taken")
    if get_user_by_email(email):
        raise ValueError("Email already registered")

    data = _read_users()
    now = datetime.now().isoformat()

    new_user = {
        "id": f"user-{uuid.uuid4().hex[:8]}",
        "username": username.lower(),
        "email": email.lower(),
        "password_hash": hash_password(password),
        "full_name": full_name or username,
        "created_at": now,
    }

    data["users"].append(new_user)
    _write_users(data)

    # Return without the password hash
    return {k: v for k, v in new_user.items() if k != "password_hash"}


def authenticate_user(username: str, password: str) -> Optional[dict]:
    """Verify credentials and return user dict (sans password) or None."""
    user = get_user_by_username(username)
    if not user:
        return None
    if not verify_password(password, user["password_hash"]):
        return None
    return {k: v for k, v in user.items() if k != "password_hash"}
