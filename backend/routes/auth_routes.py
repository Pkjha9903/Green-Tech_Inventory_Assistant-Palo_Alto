"""
Auth Routes — registration, login, and user profile endpoints.
===============================================================
POST /api/auth/register → create a new user account
POST /api/auth/login    → authenticate and get JWT token
GET  /api/auth/me       → get current user profile (requires token)
"""

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from models.user import UserRegister, UserLogin, Token
from services.auth_service import (
    create_user,
    authenticate_user,
    create_access_token,
    decode_token,
    get_user_by_id,
)

router = APIRouter()
security = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Dependency that extracts and validates the JWT from the Authorization header."""
    token = credentials.credentials
    payload = decode_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return {k: v for k, v in user.items() if k != "password_hash"}


@router.post("/register")
def register(data: UserRegister):
    """Create a new user account."""
    try:
        user = create_user(
            username=data.username,
            email=data.email,
            password=data.password,
            full_name=data.full_name,
        )
        # Auto-login after registration
        token = create_access_token(data={"sub": user["id"], "username": user["username"]})
        return {
            "message": "Account created successfully",
            "access_token": token,
            "token_type": "bearer",
            "user": user,
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Registration failed: {str(e)}")


@router.post("/login")
def login(data: UserLogin):
    """Authenticate user and return JWT token."""
    user = authenticate_user(data.username, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = create_access_token(data={"sub": user["id"], "username": user["username"]})
    return {
        "message": "Login successful",
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    """Get the currently authenticated user's profile."""
    return current_user
