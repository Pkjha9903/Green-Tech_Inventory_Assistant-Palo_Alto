"""
Green-Tech Inventory Assistant — FastAPI Backend
=================================================
A smart inventory management system for small businesses.
Provides REST API endpoints for inventory CRUD, AI text parsing,
dashboard analytics, smart insights, and user authentication.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes.inventory_routes import router as inventory_router
from routes.ai_routes import router as ai_router
from routes.dashboard_routes import router as dashboard_router
from routes.auth_routes import router as auth_router
import uvicorn

# ── App Initialization ────────────────────────────────────────────
app = FastAPI(
    title="Green-Tech Inventory Assistant",
    description="Smart inventory management API with AI-powered insights",
    version="1.0.0",
)

# ── CORS — allow React dev server to call the API ─────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Register Routers ─────────────────────────────────────────────
app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(inventory_router, prefix="/api/inventory", tags=["Inventory"])
app.include_router(ai_router, prefix="/api/ai", tags=["AI Assistant"])
app.include_router(dashboard_router, prefix="/api/dashboard", tags=["Dashboard"])


@app.get("/", tags=["Root"])
def root():
    """Health-check / welcome endpoint."""
    return {
        "message": "Green-Tech Inventory Assistant API",
        "version": "1.0.0",
        "docs": "/docs",
    }


# ── Run with Uvicorn ──────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
